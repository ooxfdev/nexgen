begin;

-- Explicit deny policies make the server-only posture visible to auditors and tooling.
create policy "users_deny_all" on public.users for all using (false) with check (false);
create policy "profiles_deny_all" on public.profiles for all using (false) with check (false);
create policy "user_roles_deny_all" on public.user_roles for all using (false) with check (false);
create policy "memberships_deny_all" on public.memberships for all using (false) with check (false);
create policy "user_settings_deny_all" on public.user_settings for all using (false) with check (false);
create policy "feature_flags_deny_all" on public.feature_flags for all using (false) with check (false);
create policy "notifications_deny_all" on public.notifications for all using (false) with check (false);
create policy "audit_logs_deny_all" on public.audit_logs for all using (false) with check (false);
create policy "activity_events_deny_all" on public.activity_events for all using (false) with check (false);

-- Cover foreign keys used by joins/deletes and satisfy the performance advisor.
create index audit_logs_actor_user_id_idx on public.audit_logs (actor_user_id);
create index role_permissions_permission_id_idx on public.role_permissions (permission_id);
create index user_roles_granted_by_idx on public.user_roles (granted_by);
create index user_roles_role_id_idx on public.user_roles (role_id);

commit;
