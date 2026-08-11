begin;

alter table public.resources
  add column submitted_at timestamptz,
  add column reviewed_at timestamptz,
  add column reviewed_by_user_id uuid references public.users(id) on delete set null,
  add column review_note text,
  add constraint resources_review_note_length
    check (review_note is null or length(review_note) <= 2000);

create index resources_review_queue_idx
  on public.resources (status, submitted_at asc, created_at asc)
  where deleted_at is null and status = 'pending_review';

create or replace function public.create_resource_submission(
  p_user_id uuid,
  p_type public.resource_type,
  p_title text,
  p_description text,
  p_source_url text,
  p_original_creator text,
  p_cover_url text,
  p_category_id uuid,
  p_language text,
  p_tag_ids uuid[] default '{}'::uuid[]
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_resource_id uuid;
begin
  if p_user_id is null or not exists (
    select 1 from public.users where id = p_user_id and deleted_at is null
  ) then
    raise exception 'resource_submission_invalid_user';
  end if;

  if length(trim(coalesce(p_title, ''))) = 0 then
    raise exception 'resource_submission_title_required';
  end if;
  if length(trim(coalesce(p_language, ''))) = 0 then
    raise exception 'resource_submission_language_required';
  end if;
  if length(trim(coalesce(p_source_url, ''))) = 0
     or p_source_url !~* '^https?://' then
    raise exception 'resource_submission_source_url_required';
  end if;
  if p_cover_url is not null and length(trim(p_cover_url)) > 0
     and p_cover_url !~* '^https?://' then
    raise exception 'resource_submission_cover_url_invalid';
  end if;

  if p_category_id is not null and not exists (
    select 1 from public.resource_categories where id = p_category_id
  ) then
    raise exception 'resource_submission_invalid_category';
  end if;

  if exists (
    select 1
    from unnest(coalesce(p_tag_ids, '{}'::uuid[])) as supplied(tag_id)
    left join public.resource_tags t on t.id = supplied.tag_id
    where t.id is null
  ) then
    raise exception 'resource_submission_invalid_tag';
  end if;

  insert into public.resources (
    type,
    title,
    description,
    source_url,
    original_creator,
    cover_url,
    category_id,
    language,
    rights_status,
    status,
    visibility,
    created_by_user_id,
    submitted_at
  ) values (
    p_type,
    trim(p_title),
    nullif(trim(coalesce(p_description, '')), ''),
    trim(p_source_url),
    nullif(trim(coalesce(p_original_creator, '')), ''),
    nullif(trim(coalesce(p_cover_url, '')), ''),
    p_category_id,
    trim(p_language),
    'external',
    'pending_review',
    'reviewers',
    p_user_id,
    now()
  )
  returning id into v_resource_id;

  insert into public.resource_tag_links(resource_id, tag_id)
  select v_resource_id, supplied.tag_id
  from (
    select distinct unnest(coalesce(p_tag_ids, '{}'::uuid[])) as tag_id
  ) supplied;

  insert into public.activity_events(user_id, event_type, payload)
  values (
    p_user_id,
    'knowledge.resource.submitted',
    jsonb_build_object('resourceId', v_resource_id)
  );

  return v_resource_id;
end;
$$;

create or replace function public.revise_resource_submission(
  p_resource_id uuid,
  p_user_id uuid,
  p_type public.resource_type,
  p_title text,
  p_description text,
  p_source_url text,
  p_original_creator text,
  p_cover_url text,
  p_category_id uuid,
  p_language text,
  p_tag_ids uuid[] default '{}'::uuid[]
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_resource_id uuid;
begin
  if length(trim(coalesce(p_title, ''))) = 0 then
    raise exception 'resource_submission_title_required';
  end if;
  if length(trim(coalesce(p_language, ''))) = 0 then
    raise exception 'resource_submission_language_required';
  end if;
  if length(trim(coalesce(p_source_url, ''))) = 0
     or p_source_url !~* '^https?://' then
    raise exception 'resource_submission_source_url_required';
  end if;
  if p_cover_url is not null and length(trim(p_cover_url)) > 0
     and p_cover_url !~* '^https?://' then
    raise exception 'resource_submission_cover_url_invalid';
  end if;

  if p_category_id is not null and not exists (
    select 1 from public.resource_categories where id = p_category_id
  ) then
    raise exception 'resource_submission_invalid_category';
  end if;

  if exists (
    select 1
    from unnest(coalesce(p_tag_ids, '{}'::uuid[])) as supplied(tag_id)
    left join public.resource_tags t on t.id = supplied.tag_id
    where t.id is null
  ) then
    raise exception 'resource_submission_invalid_tag';
  end if;

  update public.resources
  set type = p_type,
      title = trim(p_title),
      description = nullif(trim(coalesce(p_description, '')), ''),
      source_url = trim(p_source_url),
      original_creator = nullif(trim(coalesce(p_original_creator, '')), ''),
      cover_url = nullif(trim(coalesce(p_cover_url, '')), ''),
      category_id = p_category_id,
      language = trim(p_language),
      rights_status = 'external',
      status = 'pending_review',
      visibility = 'reviewers',
      submitted_at = now(),
      reviewed_at = null,
      reviewed_by_user_id = null,
      review_note = null,
      published_at = null
  where id = p_resource_id
    and created_by_user_id = p_user_id
    and status = 'needs_changes'
    and deleted_at is null
  returning id into v_resource_id;

  if v_resource_id is null then
    raise exception 'resource_submission_revision_not_allowed';
  end if;

  delete from public.resource_tag_links where resource_id = v_resource_id;
  insert into public.resource_tag_links(resource_id, tag_id)
  select v_resource_id, supplied.tag_id
  from (
    select distinct unnest(coalesce(p_tag_ids, '{}'::uuid[])) as tag_id
  ) supplied;

  insert into public.activity_events(user_id, event_type, payload)
  values (
    p_user_id,
    'knowledge.resource.resubmitted',
    jsonb_build_object('resourceId', v_resource_id)
  );

  return v_resource_id;
end;
$$;

create or replace function public.review_resource_submission(
  p_resource_id uuid,
  p_reviewer_user_id uuid,
  p_decision text,
  p_note text default null
)
returns public.resource_status
language plpgsql
security definer
set search_path = public
as $$
declare
  v_before public.resource_status;
  v_after public.resource_status;
  v_note text := nullif(trim(coalesce(p_note, '')), '');
begin
  if p_decision not in ('approve', 'reject', 'needs_changes') then
    raise exception 'resource_review_invalid_decision';
  end if;
  if p_decision in ('reject', 'needs_changes') and v_note is null then
    raise exception 'resource_review_note_required';
  end if;
  if v_note is not null and length(v_note) > 2000 then
    raise exception 'resource_review_note_too_long';
  end if;

  select status into v_before
  from public.resources
  where id = p_resource_id
    and status = 'pending_review'
    and deleted_at is null
  for update;

  if v_before is null then
    raise exception 'resource_review_not_pending';
  end if;

  v_after := case p_decision
    when 'approve' then 'published'::public.resource_status
    when 'reject' then 'rejected'::public.resource_status
    else 'needs_changes'::public.resource_status
  end;

  update public.resources
  set status = v_after,
      visibility = case
        when v_after = 'published' then 'members'::public.resource_visibility
        else 'reviewers'::public.resource_visibility
      end,
      reviewed_at = now(),
      reviewed_by_user_id = p_reviewer_user_id,
      review_note = v_note,
      published_at = case when v_after = 'published' then now() else null end
  where id = p_resource_id;

  insert into public.audit_logs(
    actor_user_id,
    action,
    target_type,
    target_id,
    before_data,
    after_data
  ) values (
    p_reviewer_user_id,
    'knowledge.resource.review',
    'resource',
    p_resource_id::text,
    jsonb_build_object('status', v_before),
    jsonb_build_object('status', v_after, 'decision', p_decision)
  );

  insert into public.activity_events(user_id, event_type, payload)
  select created_by_user_id,
         'knowledge.resource.reviewed',
         jsonb_build_object('resourceId', id, 'status', v_after)
  from public.resources
  where id = p_resource_id;

  return v_after;
end;
$$;

revoke all on function public.create_resource_submission(
  uuid, public.resource_type, text, text, text, text, text, uuid, text, uuid[]
) from public, anon, authenticated;
revoke all on function public.revise_resource_submission(
  uuid, uuid, public.resource_type, text, text, text, text, text, uuid, text, uuid[]
) from public, anon, authenticated;
revoke all on function public.review_resource_submission(
  uuid, uuid, text, text
) from public, anon, authenticated;

grant execute on function public.create_resource_submission(
  uuid, public.resource_type, text, text, text, text, text, uuid, text, uuid[]
) to service_role;
grant execute on function public.revise_resource_submission(
  uuid, uuid, public.resource_type, text, text, text, text, text, uuid, text, uuid[]
) to service_role;
grant execute on function public.review_resource_submission(
  uuid, uuid, text, text
) to service_role;

commit;
