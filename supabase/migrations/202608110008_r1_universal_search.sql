begin;

create index resources_universal_search_fts_idx
  on public.resources using gin (
    to_tsvector(
      'simple',
      coalesce(title, '') || ' ' || coalesce(description, '') || ' ' || coalesce(original_creator, '')
    )
  )
  where deleted_at is null
    and status = 'published'
    and visibility in ('public', 'members')
    and type in ('book', 'pdf', 'video', 'article', 'website', 'tool');

create or replace function public.search_published_resources_v1(
  p_query text default null,
  p_type public.resource_type default null,
  p_category_slug text default null,
  p_tag_slug text default null,
  p_page integer default 1,
  p_page_size integer default 18
)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog
as $$
  with raw_params as (
    select
      nullif(left(btrim(coalesce(p_query, '')), 120), '') as query_text,
      p_type as resource_type,
      nullif(lower(left(btrim(coalesce(p_category_slug, '')), 80)), '') as category_slug,
      nullif(lower(left(btrim(coalesce(p_tag_slug, '')), 80)), '') as tag_slug,
      least(10000, greatest(1, coalesce(p_page, 1))) as page,
      least(50, greatest(1, coalesce(p_page_size, 18))) as page_size
  ),
  params as (
    select
      raw_params.*,
      case
        when query_text is null then null
        else websearch_to_tsquery('simple', query_text)
      end as tsquery
    from raw_params
  ),
  prepared as (
    select
      r.id,
      r.type,
      r.title,
      r.description,
      r.original_creator,
      r.cover_url,
      c.slug as category_slug,
      c.name as category_name,
      coalesce(tag_data.tags, '[]'::jsonb) as tags,
      coalesce(r.published_at, r.created_at) as published_sort_at,
      p.page,
      p.page_size,
      case
        when p.query_text is null then 0::real
        else
          ts_rank_cd(search_doc.resource_vector, p.tsquery)
          + case when lower(r.title) = lower(p.query_text) then 2 else 0 end
          + case when lower(r.title) like lower(p.query_text) || '%' then 0.5 else 0 end
      end as relevance
    from public.resources r
    cross join params p
    left join public.resource_categories c on c.id = r.category_id
    left join lateral (
      select
        coalesce(string_agg(t.name, ' ' order by lower(t.name), t.slug), '') as tag_names,
        coalesce(
          jsonb_agg(
            jsonb_build_object('slug', t.slug, 'name', t.name)
            order by lower(t.name), t.slug
          ),
          '[]'::jsonb
        ) as tags
      from public.resource_tag_links rtl
      join public.resource_tags t on t.id = rtl.tag_id
      where rtl.resource_id = r.id
    ) tag_data on true
    cross join lateral (
      select to_tsvector(
        'simple',
        coalesce(r.title, '') || ' ' || coalesce(r.description, '') || ' ' || coalesce(r.original_creator, '')
      ) as resource_vector
    ) search_doc
    where r.deleted_at is null
      and r.status = 'published'
      and r.visibility in ('public', 'members')
      and r.type in ('book', 'pdf', 'video', 'article', 'website', 'tool')
      and (p.resource_type is null or r.type = p.resource_type)
      and (p.category_slug is null or lower(c.slug) = p.category_slug)
      and (
        p.tag_slug is null
        or exists (
          select 1
          from public.resource_tag_links rtl_filter
          join public.resource_tags t_filter on t_filter.id = rtl_filter.tag_id
          where rtl_filter.resource_id = r.id
            and lower(t_filter.slug) = p.tag_slug
        )
      )
      and (
        p.query_text is null
        or search_doc.resource_vector @@ p.tsquery
        or position(lower(p.query_text) in lower(coalesce(c.name, ''))) > 0
        or position(lower(p.query_text) in lower(coalesce(tag_data.tag_names, ''))) > 0
      )
  ),
  ranked as (
    select
      prepared.*,
      row_number() over (
        order by relevance desc, published_sort_at desc, id
      ) as row_num
    from prepared
  ),
  paged as (
    select *
    from ranked
    where row_num > ((page - 1) * page_size)
      and row_num <= (page * page_size)
  )
  select jsonb_build_object(
    'items', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', id,
            'type', type,
            'title', title,
            'description', description,
            'originalCreator', original_creator,
            'coverUrl', cover_url,
            'category', case
              when category_slug is null or category_name is null then null
              else jsonb_build_object('slug', category_slug, 'name', category_name)
            end,
            'tags', tags
          )
          order by row_num
        )
        from paged
      ),
      '[]'::jsonb
    ),
    'total', (select count(*) from prepared),
    'page', (select page from params),
    'page_size', (select page_size from params)
  );
$$;

create or replace function public.list_universal_search_facets_v1()
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog
as $$
  with eligible as (
    select r.id, r.category_id
    from public.resources r
    where r.deleted_at is null
      and r.status = 'published'
      and r.visibility in ('public', 'members')
      and r.type in ('book', 'pdf', 'video', 'article', 'website', 'tool')
  )
  select jsonb_build_object(
    'categories', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object('slug', category_values.slug, 'name', category_values.name)
          order by lower(category_values.name), category_values.slug
        )
        from (
          select distinct c.slug, c.name
          from eligible e
          join public.resource_categories c on c.id = e.category_id
        ) category_values
      ),
      '[]'::jsonb
    ),
    'tags', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object('slug', tag_values.slug, 'name', tag_values.name)
          order by lower(tag_values.name), tag_values.slug
        )
        from (
          select distinct t.slug, t.name
          from eligible e
          join public.resource_tag_links rtl on rtl.resource_id = e.id
          join public.resource_tags t on t.id = rtl.tag_id
        ) tag_values
      ),
      '[]'::jsonb
    )
  );
$$;

revoke all on function public.search_published_resources_v1(
  text,
  public.resource_type,
  text,
  text,
  integer,
  integer
) from public, anon, authenticated;
grant execute on function public.search_published_resources_v1(
  text,
  public.resource_type,
  text,
  text,
  integer,
  integer
) to service_role;

revoke all on function public.list_universal_search_facets_v1()
  from public, anon, authenticated;
grant execute on function public.list_universal_search_facets_v1()
  to service_role;

commit;
