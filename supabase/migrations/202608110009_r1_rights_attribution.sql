begin;

alter table public.resources
  add constraint resources_published_rights_metadata_complete
  check (
    status <> 'published'
    or (
      last_verified_at is not null
      and (
        rights_status = 'owned'
        or (
          source_url is not null
          and length(trim(source_url)) > 0
          and source_url ~* '^https?://'
        )
      )
    )
  );

-- Preserve the legacy R1.8 signature for rolling compatibility, but do not let
-- it approve resources without the R1.10 rights verification contract.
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
begin
  if p_decision = 'approve' then
    raise exception 'resource_review_rights_required';
  end if;

  return public.review_resource_submission_with_rights(
    p_resource_id,
    p_reviewer_user_id,
    p_decision,
    p_note,
    null,
    null,
    null,
    false
  );
end;
$$;

create or replace function public.review_resource_submission_with_rights(
  p_resource_id uuid,
  p_reviewer_user_id uuid,
  p_decision text,
  p_note text default null,
  p_rights_status public.resource_rights_status default null,
  p_source_url text default null,
  p_original_creator text default null,
  p_rights_verified boolean default false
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
  v_source_url text := nullif(trim(coalesce(p_source_url, '')), '');
  v_original_creator text := nullif(trim(coalesce(p_original_creator, '')), '');
  v_verified_at timestamptz;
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
  if v_original_creator is not null and length(v_original_creator) > 240 then
    raise exception 'resource_review_creator_too_long';
  end if;

  if p_decision = 'approve' then
    if p_rights_status is null then
      raise exception 'resource_review_rights_status_required';
    end if;
    if not coalesce(p_rights_verified, false) then
      raise exception 'resource_review_rights_verification_required';
    end if;
    if p_rights_status <> 'owned' and (
      v_source_url is null or v_source_url !~* '^https?://'
    ) then
      raise exception 'resource_review_source_url_required';
    end if;
    if v_source_url is not null and v_source_url !~* '^https?://' then
      raise exception 'resource_review_source_url_invalid';
    end if;
    v_verified_at := now();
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
      rights_status = case when v_after = 'published' then p_rights_status else rights_status end,
      source_url = case when v_after = 'published' then v_source_url else source_url end,
      original_creator = case when v_after = 'published' then v_original_creator else original_creator end,
      last_verified_at = case when v_after = 'published' then v_verified_at else last_verified_at end,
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
    jsonb_build_object(
      'status', v_after,
      'decision', p_decision,
      'rightsStatus', case when v_after = 'published' then p_rights_status else null end,
      'rightsVerifiedAt', case when v_after = 'published' then v_verified_at else null end
    )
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

revoke all on function public.review_resource_submission_with_rights(
  uuid, uuid, text, text, public.resource_rights_status, text, text, boolean
) from public, anon, authenticated;
grant execute on function public.review_resource_submission_with_rights(
  uuid, uuid, text, text, public.resource_rights_status, text, text, boolean
) to service_role;

-- The legacy function remains service-role callable for reject/needs_changes
-- during rolling deployment, but it can no longer approve without R1.10 data.
revoke all on function public.review_resource_submission(
  uuid, uuid, text, text
) from public, anon, authenticated;
grant execute on function public.review_resource_submission(
  uuid, uuid, text, text
) to service_role;

commit;
