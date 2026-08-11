begin;

alter table public.resource_categories
  add column archived_at timestamptz;

create or replace function public.ensure_active_resource_category()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' and new.category_id is not distinct from old.category_id then
    return new;
  end if;
  if new.category_id is not null and not exists (
    select 1
    from public.resource_categories c
    where c.id = new.category_id
      and c.archived_at is null
  ) then
    raise exception 'resource_category_not_active';
  end if;
  return new;
end;
$$;

create trigger resources_require_active_category
before insert or update of category_id on public.resources
for each row execute function public.ensure_active_resource_category();

create or replace function public.update_published_resource_metadata(
  p_resource_id uuid,
  p_actor_user_id uuid,
  p_type public.resource_type,
  p_title text,
  p_description text,
  p_source_url text,
  p_original_creator text,
  p_cover_url text,
  p_category_id uuid,
  p_language text,
  p_rights_status public.resource_rights_status,
  p_visibility public.resource_visibility,
  p_tag_ids uuid[] default '{}'::uuid[],
  p_rights_verified boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_resource_id uuid;
  v_source_url text := nullif(trim(coalesce(p_source_url, '')), '');
  v_original_creator text := nullif(trim(coalesce(p_original_creator, '')), '');
  v_cover_url text := nullif(trim(coalesce(p_cover_url, '')), '');
  v_before jsonb;
  v_verified_at timestamptz := now();
  v_current_category_id uuid;
  v_private_pdf_available boolean;
begin
  if p_actor_user_id is null or not exists (
    select 1 from public.users where id = p_actor_user_id and deleted_at is null
  ) then
    raise exception 'resource_management_invalid_actor';
  end if;
  if length(trim(coalesce(p_title, ''))) = 0 or length(trim(p_title)) > 240 then
    raise exception 'resource_management_title_invalid';
  end if;
  if p_description is not null and length(p_description) > 4000 then
    raise exception 'resource_management_description_invalid';
  end if;
  if length(trim(coalesce(p_language, ''))) = 0 or length(trim(p_language)) > 32 then
    raise exception 'resource_management_language_invalid';
  end if;
  if p_visibility not in ('public'::public.resource_visibility, 'members'::public.resource_visibility) then
    raise exception 'resource_management_visibility_invalid';
  end if;
  if not coalesce(p_rights_verified, false) then
    raise exception 'resource_management_rights_verification_required';
  end if;
  if p_rights_status <> 'owned' and (
    v_source_url is null or v_source_url !~* '^https?://'
  ) then
    raise exception 'resource_management_source_url_required';
  end if;
  if v_source_url is not null and v_source_url !~* '^https?://' then
    raise exception 'resource_management_source_url_invalid';
  end if;
  if v_cover_url is not null and v_cover_url !~* '^https?://' then
    raise exception 'resource_management_cover_url_invalid';
  end if;
  if v_original_creator is not null and length(v_original_creator) > 240 then
    raise exception 'resource_management_creator_invalid';
  end if;
  if exists (
    select 1
    from unnest(coalesce(p_tag_ids, '{}'::uuid[])) as supplied(tag_id)
    left join public.resource_tags t on t.id = supplied.tag_id
    where t.id is null
  ) then
    raise exception 'resource_management_tag_invalid';
  end if;

  select
    jsonb_build_object(
      'type', r.type,
      'title', r.title,
      'description', r.description,
      'sourceUrl', r.source_url,
      'originalCreator', r.original_creator,
      'coverUrl', r.cover_url,
      'categoryId', r.category_id,
      'language', r.language,
      'rightsStatus', r.rights_status,
      'visibility', r.visibility,
      'lastVerifiedAt', r.last_verified_at,
      'privatePdfAvailable', r.private_pdf_available
    ),
    r.category_id,
    r.private_pdf_available
  into v_before, v_current_category_id, v_private_pdf_available
  from public.resources r
  where r.id = p_resource_id
    and r.status = 'published'
    and r.deleted_at is null
  for update;

  if v_before is null then
    raise exception 'resource_management_not_published';
  end if;
  if p_category_id is distinct from v_current_category_id
     and p_category_id is not null
     and not exists (
       select 1 from public.resource_categories
       where id = p_category_id and archived_at is null
     ) then
    raise exception 'resource_management_category_invalid';
  end if;
  if v_private_pdf_available and (
    p_type <> 'pdf'::public.resource_type
    or p_rights_status = 'external'::public.resource_rights_status
  ) then
    raise exception 'resource_management_private_pdf_conflict';
  end if;

  update public.resources
  set type = p_type,
      title = trim(p_title),
      description = nullif(trim(coalesce(p_description, '')), ''),
      source_url = v_source_url,
      original_creator = v_original_creator,
      cover_url = v_cover_url,
      category_id = p_category_id,
      language = trim(p_language),
      rights_status = p_rights_status,
      visibility = p_visibility,
      last_verified_at = v_verified_at
  where id = p_resource_id
  returning id into v_resource_id;

  delete from public.resource_tag_links where resource_id = v_resource_id;
  insert into public.resource_tag_links(resource_id, tag_id)
  select v_resource_id, supplied.tag_id
  from (
    select distinct unnest(coalesce(p_tag_ids, '{}'::uuid[])) as tag_id
  ) supplied;

  insert into public.audit_logs(
    actor_user_id,
    action,
    target_type,
    target_id,
    before_data,
    after_data
  ) values (
    p_actor_user_id,
    'knowledge.resource.metadata_updated',
    'resource',
    p_resource_id::text,
    v_before,
    jsonb_build_object(
      'type', p_type,
      'title', trim(p_title),
      'description', nullif(trim(coalesce(p_description, '')), ''),
      'sourceUrl', v_source_url,
      'originalCreator', v_original_creator,
      'coverUrl', v_cover_url,
      'categoryId', p_category_id,
      'language', trim(p_language),
      'rightsStatus', p_rights_status,
      'visibility', p_visibility,
      'lastVerifiedAt', v_verified_at
    )
  );

  return v_resource_id;
end;
$$;

create or replace function public.save_resource_category(
  p_actor_user_id uuid,
  p_category_id uuid,
  p_slug text,
  p_name text,
  p_description text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_slug text := lower(trim(coalesce(p_slug, '')));
  v_name text := trim(coalesce(p_name, ''));
  v_description text := nullif(trim(coalesce(p_description, '')), '');
  v_before jsonb;
begin
  if p_actor_user_id is null or not exists (
    select 1 from public.users where id = p_actor_user_id and deleted_at is null
  ) then
    raise exception 'resource_category_invalid_actor';
  end if;
  if v_slug = '' or v_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(v_slug) > 80 then
    raise exception 'resource_category_slug_invalid';
  end if;
  if v_name = '' or length(v_name) > 120 then
    raise exception 'resource_category_name_invalid';
  end if;
  if v_description is not null and length(v_description) > 1000 then
    raise exception 'resource_category_description_invalid';
  end if;

  if p_category_id is null then
    insert into public.resource_categories(slug, name, description)
    values (v_slug, v_name, v_description)
    returning id into v_id;

    insert into public.audit_logs(actor_user_id, action, target_type, target_id, after_data)
    values (
      p_actor_user_id,
      'knowledge.category.created',
      'resource_category',
      v_id::text,
      jsonb_build_object('slug', v_slug, 'name', v_name, 'description', v_description)
    );
    return v_id;
  end if;

  select jsonb_build_object(
    'slug', c.slug,
    'name', c.name,
    'description', c.description,
    'archivedAt', c.archived_at
  ) into v_before
  from public.resource_categories c
  where c.id = p_category_id
  for update;

  if v_before is null then
    raise exception 'resource_category_not_found';
  end if;

  update public.resource_categories
  set slug = v_slug,
      name = v_name,
      description = v_description
  where id = p_category_id
  returning id into v_id;

  insert into public.audit_logs(actor_user_id, action, target_type, target_id, before_data, after_data)
  values (
    p_actor_user_id,
    'knowledge.category.updated',
    'resource_category',
    v_id::text,
    v_before,
    jsonb_build_object(
      'slug', v_slug,
      'name', v_name,
      'description', v_description,
      'archivedAt', (select archived_at from public.resource_categories where id = v_id)
    )
  );

  return v_id;
end;
$$;

create or replace function public.set_resource_category_archived(
  p_actor_user_id uuid,
  p_category_id uuid,
  p_archived boolean
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_before timestamptz;
  v_after timestamptz;
begin
  if p_actor_user_id is null or not exists (
    select 1 from public.users where id = p_actor_user_id and deleted_at is null
  ) then
    raise exception 'resource_category_invalid_actor';
  end if;

  select archived_at into v_before
  from public.resource_categories
  where id = p_category_id
  for update;

  if not found then
    raise exception 'resource_category_not_found';
  end if;

  v_after := case when coalesce(p_archived, false) then now() else null end;
  update public.resource_categories
  set archived_at = v_after
  where id = p_category_id
  returning id into v_id;

  insert into public.audit_logs(actor_user_id, action, target_type, target_id, before_data, after_data)
  values (
    p_actor_user_id,
    case when p_archived then 'knowledge.category.archived' else 'knowledge.category.unarchived' end,
    'resource_category',
    v_id::text,
    jsonb_build_object('archivedAt', v_before),
    jsonb_build_object('archivedAt', v_after)
  );

  return v_id;
end;
$$;

revoke all on function public.update_published_resource_metadata(
  uuid, uuid, public.resource_type, text, text, text, text, text, uuid, text,
  public.resource_rights_status, public.resource_visibility, uuid[], boolean
) from public, anon, authenticated;
grant execute on function public.update_published_resource_metadata(
  uuid, uuid, public.resource_type, text, text, text, text, text, uuid, text,
  public.resource_rights_status, public.resource_visibility, uuid[], boolean
) to service_role;

revoke all on function public.save_resource_category(uuid, uuid, text, text, text)
  from public, anon, authenticated;
grant execute on function public.save_resource_category(uuid, uuid, text, text, text)
  to service_role;

revoke all on function public.set_resource_category_archived(uuid, uuid, boolean)
  from public, anon, authenticated;
grant execute on function public.set_resource_category_archived(uuid, uuid, boolean)
  to service_role;

commit;
