begin;

-- Keep timestamps trustworthy at the database boundary.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger users_set_updated_at
before update on public.users
for each row execute function public.set_updated_at();

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger memberships_set_updated_at
before update on public.memberships
for each row execute function public.set_updated_at();

create trigger user_settings_set_updated_at
before update on public.user_settings
for each row execute function public.set_updated_at();

create trigger feature_flags_set_updated_at
before update on public.feature_flags
for each row execute function public.set_updated_at();

-- Feature flags are evaluated server-side because allow_user_ids contains
-- internal user identifiers and rollout logic is a control-plane concern.
drop policy if exists "feature_flags_read" on public.feature_flags;

-- Explicitly remove direct browser access to sensitive identity/control tables.
revoke all on table public.users from anon, authenticated;
revoke all on table public.profiles from anon, authenticated;
revoke all on table public.user_roles from anon, authenticated;
revoke all on table public.memberships from anon, authenticated;
revoke all on table public.user_settings from anon, authenticated;
revoke all on table public.feature_flags from anon, authenticated;
revoke all on table public.notifications from anon, authenticated;
revoke all on table public.audit_logs from anon, authenticated;
revoke all on table public.activity_events from anon, authenticated;

-- Public metadata remains read-only; assignments stay server controlled.
revoke all on table public.roles from anon, authenticated;
revoke all on table public.permissions from anon, authenticated;
revoke all on table public.role_permissions from anon, authenticated;
grant select on table public.roles to anon, authenticated;
grant select on table public.permissions to anon, authenticated;
grant select on table public.role_permissions to anon, authenticated;

commit;
