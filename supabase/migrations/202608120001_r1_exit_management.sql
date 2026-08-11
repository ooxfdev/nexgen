begin;

create or replace function public.manage_resource_metadata(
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
  p_status public.resource_status,
  p_last_verified_at timestamptz,
  p_tag_ids uuid[] default '{}'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_before jsonb;
  v_after jsonb;
begin
  if p_actor_user_id is null or not exists (select 1 from public.users where id = p_actor_user_id) then
    raise exception 'knowledge_management_actor_invalid';
  end if;
  if p_resource_id is null then
    raise exception 'knowledge_management_resource_invalid';
  end if;
  if length(trim(coalesce(p_title, ''))) = 0 or length(trim(coalesce(p_language, ''))) = 0 then
    raise exception 'knowledge_management_metadata_invalid';
  end if;
  if p_status not in ('published'::public.resource_status, 'archived'::public.resource_status) then
    raise exception 'knowledge_management_status_invalid';
  end if;
  if p_rights_status = 'external'::public.resource_rights_status and nullif(trim(coalesce(p_source_url, '')), '') is null then
    raise exception 'knowledge_management_source_required';
  end if;
  if p_category_id is not null and not exists (select 1 from public.resource_categories where id = p_category_id) then
    raise exception 'knowledge_management_category_invalid';
  end if;
  if exists (
    select 1 from unnest(coalesce(p_tag_ids, '{}'::uuid[])) tag_id
    where not exists (select 1 from public.resource_tags t where t.id = tag_id)
  ) then
    raise exception 'knowledge_management_tag_invalid';
  end if;

  select to_jsonb(r) into v_before
  from public.resources r
  where r.id = p_resource_id and r.deleted_at is null
  for update;
  if v_before is null then
    raise exception 'knowledge_management_resource_not_found';
  end if;

  update public.resources
  set
    type = p_type,
    title = trim(p_title),
    description = nullif(trim(coalesce(p_description, '')), ''),
    source_url = nullif(trim(coalesce(p_source_url, '')), ''),
    original_creator = nullif(trim(coalesce(p_original_creator, '')), ''),
    cover_url = nullif(trim(coalesce(p_cover_url, '')), ''),
    category_id = p_category_id,
    language = trim(p_language),
    rights_status = p_rights_status,
    visibility = p_visibility,
    status = p_status,
    last_verified_at = p_last_verified_at,
    published_at = case when p_status = 'published' and published_at is null then now() else published_at end
  where id = p_resource_id;

  delete from public.resource_tag_links where resource_id = p_resource_id;
  insert into public.resource_tag_links(resource_id, tag_id)
  select p_resource_id, tag_id
  from (select distinct unnest(coalesce(p_tag_ids, '{}'::uuid[])) as tag_id) tags;

  select to_jsonb(r) into v_after from public.resources r where r.id = p_resource_id;
  insert into public.audit_logs(actor_user_id, action, target_type, target_id, before_data, after_data)
  values (p_actor_user_id, 'knowledge.resource.metadata_updated', 'resource', p_resource_id::text, v_before, v_after);

  return p_resource_id;
end;
$$;

create or replace function public.create_resource_category(
  p_actor_user_id uuid,
  p_slug text,
  p_name text,
  p_description text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_after jsonb;
begin
  if p_actor_user_id is null or not exists (select 1 from public.users where id = p_actor_user_id) then
    raise exception 'knowledge_management_actor_invalid';
  end if;
  if length(trim(coalesce(p_slug, ''))) = 0 or length(trim(coalesce(p_name, ''))) = 0 then
    raise exception 'knowledge_management_category_invalid';
  end if;
  if trim(p_slug) !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' then
    raise exception 'knowledge_management_category_slug_invalid';
  end if;

  insert into public.resource_categories(slug, name, description)
  values (trim(p_slug), trim(p_name), nullif(trim(coalesce(p_description, '')), ''))
  returning id into v_id;
  select to_jsonb(c) into v_after from public.resource_categories c where c.id = v_id;
  insert into public.audit_logs(actor_user_id, action, target_type, target_id, after_data)
  values (p_actor_user_id, 'knowledge.category.created', 'resource_category', v_id::text, v_after);
  return v_id;
end;
$$;

create or replace function public.update_resource_category(
  p_category_id uuid,
  p_actor_user_id uuid,
  p_slug text,
  p_name text,
  p_description text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_before jsonb;
  v_after jsonb;
begin
  if p_actor_user_id is null or not exists (select 1 from public.users where id = p_actor_user_id) then
    raise exception 'knowledge_management_actor_invalid';
  end if;
  if length(trim(coalesce(p_slug, ''))) = 0 or length(trim(coalesce(p_name, ''))) = 0 then
    raise exception 'knowledge_management_category_invalid';
  end if;
  if trim(p_slug) !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' then
    raise exception 'knowledge_management_category_slug_invalid';
  end if;

  select to_jsonb(c) into v_before from public.resource_categories c where c.id = p_category_id for update;
  if v_before is null then raise exception 'knowledge_management_category_not_found'; end if;

  update public.resource_categories
  set slug = trim(p_slug), name = trim(p_name), description = nullif(trim(coalesce(p_description, '')), '')
  where id = p_category_id;
  select to_jsonb(c) into v_after from public.resource_categories c where c.id = p_category_id;
  insert into public.audit_logs(actor_user_id, action, target_type, target_id, before_data, after_data)
  values (p_actor_user_id, 'knowledge.category.updated', 'resource_category', p_category_id::text, v_before, v_after);
  return p_category_id;
end;
$$;

revoke all on function public.manage_resource_metadata(uuid, uuid, public.resource_type, text, text, text, text, text, uuid, text, public.resource_rights_status, public.resource_visibility, public.resource_status, timestamptz, uuid[]) from public, anon, authenticated;
revoke all on function public.create_resource_category(uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.update_resource_category(uuid, uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.manage_resource_metadata(uuid, uuid, public.resource_type, text, text, text, text, text, uuid, text, public.resource_rights_status, public.resource_visibility, public.resource_status, timestamptz, uuid[]) to service_role;
grant execute on function public.create_resource_category(uuid, text, text, text) to service_role;
grant execute on function public.update_resource_category(uuid, uuid, text, text, text) to service_role;

commit;
