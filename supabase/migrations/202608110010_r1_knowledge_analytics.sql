begin;

create type public.resource_link_report_status as enum ('open', 'resolved', 'dismissed');

create table public.resource_broken_link_reports (
  id uuid primary key default gen_random_uuid(),
  resource_id uuid not null references public.resources(id) on delete cascade,
  reporter_user_id uuid not null references public.users(id) on delete cascade,
  status public.resource_link_report_status not null default 'open',
  resolution_note text,
  resolved_by_user_id uuid references public.users(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint resource_broken_link_reports_resolution_state check (
    (status = 'open' and resolved_at is null and resolved_by_user_id is null)
    or
    (status <> 'open' and resolved_at is not null and resolved_by_user_id is not null)
  )
);

create unique index resource_broken_link_reports_one_open_per_user_idx
  on public.resource_broken_link_reports(resource_id, reporter_user_id)
  where status = 'open';
create index resource_broken_link_reports_status_created_idx
  on public.resource_broken_link_reports(status, created_at desc);
create index activity_events_event_type_created_idx
  on public.activity_events(event_type, created_at desc);
create unique index activity_events_knowledge_completion_once_idx
  on public.activity_events(user_id, event_type, (payload->>'resourceId'))
  where user_id is not null
    and event_type = 'knowledge.resource.completed'
    and payload ? 'resourceId';

alter table public.resource_broken_link_reports enable row level security;

create or replace function public.create_resource_broken_link_report(
  p_user_id uuid,
  p_resource_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_report_id uuid;
  v_created boolean := false;
begin
  if not exists (
    select 1
    from public.resources r
    where r.id = p_resource_id
      and r.status = 'published'
      and r.visibility in ('public', 'members')
      and r.deleted_at is null
      and r.source_url is not null
      and r.source_url ~* '^https?://'
  ) then
    raise exception 'resource_broken_link_not_reportable';
  end if;

  insert into public.resource_broken_link_reports(resource_id, reporter_user_id)
  values (p_resource_id, p_user_id)
  on conflict do nothing
  returning id into v_report_id;

  if v_report_id is not null then
    v_created := true;
    insert into public.activity_events(user_id, event_type, payload)
    values (
      p_user_id,
      'knowledge.resource.broken_link_reported',
      jsonb_build_object('resourceId', p_resource_id, 'reportId', v_report_id)
    );
  else
    select r.id into v_report_id
    from public.resource_broken_link_reports r
    where r.resource_id = p_resource_id
      and r.reporter_user_id = p_user_id
      and r.status = 'open'
    order by r.created_at desc
    limit 1;
  end if;

  return jsonb_build_object('reportId', v_report_id, 'created', v_created);
end;
$$;

create or replace function public.review_resource_broken_link_reports(
  p_resource_id uuid,
  p_reviewer_user_id uuid,
  p_decision text,
  p_note text default null
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_note text := nullif(trim(coalesce(p_note, '')), '');
  v_count integer;
begin
  if p_decision not in ('resolved', 'dismissed') then
    raise exception 'resource_broken_link_review_invalid_decision';
  end if;
  if v_note is not null and length(v_note) > 2000 then
    raise exception 'resource_broken_link_review_note_too_long';
  end if;

  perform 1
  from public.resource_broken_link_reports r
  where r.resource_id = p_resource_id
    and r.status = 'open'
  for update;

  if not found then
    raise exception 'resource_broken_link_review_not_found';
  end if;

  update public.resource_broken_link_reports
  set status = p_decision::public.resource_link_report_status,
      resolution_note = v_note,
      resolved_by_user_id = p_reviewer_user_id,
      resolved_at = now(),
      updated_at = now()
  where resource_id = p_resource_id
    and status = 'open';
  get diagnostics v_count = row_count;

  insert into public.audit_logs(
    actor_user_id,
    action,
    target_type,
    target_id,
    before_data,
    after_data
  ) values (
    p_reviewer_user_id,
    'knowledge.resource.broken_link.review',
    'resource',
    p_resource_id::text,
    jsonb_build_object('openReports', v_count),
    jsonb_build_object('status', p_decision, 'resolvedReports', v_count)
  );

  return v_count;
end;
$$;

create or replace function public.knowledge_analytics_summary_v1(
  p_days integer default 30
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_since timestamptz;
  v_searches bigint := 0;
  v_opens bigint := 0;
  v_saves bigint := 0;
  v_completions bigint := 0;
  v_broken_reports bigint := 0;
  v_open_broken_reports bigint := 0;
  v_popular_categories jsonb := '[]'::jsonb;
begin
  if p_days < 1 or p_days > 365 then
    raise exception 'knowledge_analytics_window_invalid';
  end if;
  v_since := now() - make_interval(days => p_days);

  select
    count(*) filter (where event_type = 'knowledge.search.performed'),
    count(*) filter (where event_type = 'knowledge.resource.opened'),
    count(*) filter (where event_type = 'knowledge.resource.saved'),
    count(*) filter (where event_type = 'knowledge.resource.completed')
  into v_searches, v_opens, v_saves, v_completions
  from public.activity_events
  where created_at >= v_since;

  select count(*) into v_broken_reports
  from public.resource_broken_link_reports
  where created_at >= v_since;

  select count(*) into v_open_broken_reports
  from public.resource_broken_link_reports
  where status = 'open';

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'slug', ranked.slug,
        'name', ranked.name,
        'interactions', ranked.interactions
      )
      order by ranked.interactions desc, ranked.name
    ),
    '[]'::jsonb
  ) into v_popular_categories
  from (
    select c.slug, c.name, count(*)::bigint as interactions
    from public.activity_events a
    join public.resources r on r.id::text = a.payload->>'resourceId'
    join public.resource_categories c on c.id = r.category_id
    where a.created_at >= v_since
      and a.event_type in (
        'knowledge.resource.opened',
        'knowledge.resource.saved',
        'knowledge.resource.completed'
      )
      and r.deleted_at is null
    group by c.slug, c.name
    order by interactions desc, c.name
    limit 10
  ) ranked;

  return jsonb_build_object(
    'windowDays', p_days,
    'searches', v_searches,
    'resourceOpens', v_opens,
    'saves', v_saves,
    'completions', v_completions,
    'brokenLinkReports', v_broken_reports,
    'openBrokenLinkReports', v_open_broken_reports,
    'popularCategories', v_popular_categories
  );
end;
$$;

create or replace function public.list_open_resource_broken_link_reports_v1(
  p_limit integer default 50
)
returns table (
  resource_id uuid,
  title text,
  source_url text,
  report_count bigint,
  first_reported_at timestamptz,
  last_reported_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_limit < 1 or p_limit > 200 then
    raise exception 'resource_broken_link_report_limit_invalid';
  end if;

  return query
  select
    r.id,
    r.title,
    r.source_url,
    count(*)::bigint,
    min(br.created_at),
    max(br.created_at)
  from public.resource_broken_link_reports br
  join public.resources r on r.id = br.resource_id
  where br.status = 'open'
    and r.deleted_at is null
  group by r.id, r.title, r.source_url
  order by max(br.created_at) desc
  limit p_limit;
end;
$$;

revoke all on table public.resource_broken_link_reports from public, anon, authenticated;

revoke all on function public.create_resource_broken_link_report(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.create_resource_broken_link_report(uuid, uuid)
  to service_role;

revoke all on function public.review_resource_broken_link_reports(uuid, uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.review_resource_broken_link_reports(uuid, uuid, text, text)
  to service_role;

revoke all on function public.knowledge_analytics_summary_v1(integer)
  from public, anon, authenticated;
grant execute on function public.knowledge_analytics_summary_v1(integer)
  to service_role;

revoke all on function public.list_open_resource_broken_link_reports_v1(integer)
  from public, anon, authenticated;
grant execute on function public.list_open_resource_broken_link_reports_v1(integer)
  to service_role;

commit;
