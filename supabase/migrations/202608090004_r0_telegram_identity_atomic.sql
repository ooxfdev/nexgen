begin;

-- Atomic Telegram identity bootstrap. The service-role-only RPC keeps the
-- first-login write sequence in one transaction so a partial profile cannot
-- be left behind if any dependent insert fails.
create or replace function public.bootstrap_telegram_identity(
  p_telegram_user_id text,
  p_telegram_username text,
  p_first_name text,
  p_last_name text,
  p_avatar_url text,
  p_membership_state public.community_access_state,
  p_verified_at timestamptz default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid;
  v_deleted_at timestamptz;
  v_member_role_id uuid;
begin
  if p_telegram_user_id is null
     or p_telegram_user_id !~ '^[1-9][0-9]{0,19}$' then
    raise exception 'TELEGRAM_USER_INVALID';
  end if;

  if p_first_name is null or btrim(p_first_name) = '' then
    raise exception 'TELEGRAM_FIRST_NAME_REQUIRED';
  end if;

  select id, deleted_at
    into v_user_id, v_deleted_at
  from public.users
  where telegram_user_id = p_telegram_user_id;

  if v_deleted_at is not null then
    raise exception 'ACCOUNT_DELETED';
  end if;

  insert into public.users (
    telegram_user_id,
    telegram_username,
    first_name,
    last_name,
    avatar_url,
    last_login_at
  ) values (
    p_telegram_user_id,
    nullif(btrim(p_telegram_username), ''),
    btrim(p_first_name),
    nullif(btrim(p_last_name), ''),
    nullif(btrim(p_avatar_url), ''),
    now()
  )
  on conflict (telegram_user_id) do update set
    telegram_username = excluded.telegram_username,
    first_name = excluded.first_name,
    last_name = excluded.last_name,
    avatar_url = excluded.avatar_url,
    last_login_at = excluded.last_login_at
  returning id into v_user_id;

  insert into public.memberships (
    user_id,
    community_access,
    last_verified_at
  ) values (
    v_user_id,
    p_membership_state,
    case when p_membership_state = 'unknown' then null else p_verified_at end
  )
  on conflict (user_id) do update set
    community_access = excluded.community_access,
    last_verified_at = case
      when excluded.community_access = 'unknown'
        then public.memberships.last_verified_at
      else excluded.last_verified_at
    end;

  insert into public.profiles (user_id)
  values (v_user_id)
  on conflict (user_id) do nothing;

  insert into public.user_settings (user_id)
  values (v_user_id)
  on conflict (user_id) do nothing;

  select id into v_member_role_id
  from public.roles
  where key = 'member';

  if v_member_role_id is null then
    raise exception 'MEMBER_ROLE_MISSING';
  end if;

  insert into public.user_roles (user_id, role_id)
  values (v_user_id, v_member_role_id)
  on conflict (user_id, role_id) do nothing;

  insert into public.activity_events (user_id, event_type, payload)
  values (
    v_user_id,
    'identity.telegram_login',
    jsonb_build_object('membership_state', p_membership_state)
  );

  return v_user_id;
end;
$$;

revoke all on function public.bootstrap_telegram_identity(
  text, text, text, text, text, public.community_access_state, timestamptz
) from public, anon, authenticated;
grant execute on function public.bootstrap_telegram_identity(
  text, text, text, text, text, public.community_access_state, timestamptz
) to service_role;

commit;
