begin;

-- Nexgen's custom Telegram session architecture keeps protected database
-- access behind server-side repositories that authenticate with Supabase's
-- elevated backend key. RLS bypass alone is not sufficient: the PostgreSQL
-- service_role must also retain ordinary table/schema privileges after a
-- recreate-from-empty migration replay.
--
-- Make that runtime requirement explicit and reproducible instead of relying
-- on provider/bootstrap default privileges that can differ across local or
-- hosted Supabase versions. Browser roles remain unchanged and protected.
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select, update on all sequences in schema public to service_role;

-- Future Nexgen migrations run as the database migration owner. Preserve the
-- same server-table invariant for tables/sequences created after this point.
-- Function execution is intentionally NOT granted wholesale here: privileged
-- RPCs keep their explicit revoke/grant contracts in their own migrations.
alter default privileges in schema public
  grant select, insert, update, delete on tables to service_role;
alter default privileges in schema public
  grant usage, select, update on sequences to service_role;

commit;
