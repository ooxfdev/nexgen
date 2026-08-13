\set ON_ERROR_STOP on

DO $$
DECLARE
  actual integer;
  bucket_public boolean;
BEGIN
  SELECT count(*) INTO actual FROM public.roles;
  IF actual <> 4 THEN
    RAISE EXCEPTION 'recovery verification failed: expected 4 roles, got %', actual;
  END IF;

  SELECT count(*) INTO actual FROM public.permissions;
  IF actual <> 14 THEN
    RAISE EXCEPTION 'recovery verification failed: expected 14 permissions, got %', actual;
  END IF;

  SELECT count(*) INTO actual FROM public.role_permissions;
  IF actual <> 43 THEN
    RAISE EXCEPTION 'recovery verification failed: expected 43 role-permission grants, got %', actual;
  END IF;

  SELECT count(*) INTO actual FROM public.feature_flags;
  IF actual <> 6 THEN
    RAISE EXCEPTION 'recovery verification failed: expected 6 feature flags, got %', actual;
  END IF;

  SELECT count(*) INTO actual
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname = ANY (ARRAY[
      'users',
      'profiles',
      'roles',
      'permissions',
      'role_permissions',
      'user_roles',
      'memberships',
      'user_settings',
      'feature_flags',
      'notifications',
      'audit_logs',
      'activity_events'
    ])
    AND c.relrowsecurity;
  IF actual <> 12 THEN
    RAISE EXCEPTION 'recovery verification failed: expected RLS on 12 core tables, got %', actual;
  END IF;

  SELECT count(*) INTO actual
  FROM information_schema.role_table_grants
  WHERE grantee IN ('anon', 'authenticated')
    AND table_schema = 'public'
    AND table_name = ANY (ARRAY[
      'users',
      'profiles',
      'user_roles',
      'memberships',
      'user_settings',
      'feature_flags',
      'notifications',
      'audit_logs',
      'activity_events'
    ]);
  IF actual <> 0 THEN
    RAISE EXCEPTION 'recovery verification failed: browser roles retained % grants on sensitive tables', actual;
  END IF;

  SELECT count(*) INTO actual
  FROM information_schema.role_table_grants
  WHERE grantee IN ('anon', 'authenticated')
    AND table_schema = 'public'
    AND table_name = ANY (ARRAY['roles', 'permissions', 'role_permissions'])
    AND privilege_type <> 'SELECT';
  IF actual <> 0 THEN
    RAISE EXCEPTION 'recovery verification failed: browser roles retained % non-SELECT catalog grants', actual;
  END IF;

  IF NOT has_schema_privilege('service_role', 'public', 'USAGE') THEN
    RAISE EXCEPTION 'recovery verification failed: service_role lacks USAGE on public schema';
  END IF;

  SELECT count(*) INTO actual
  FROM pg_tables t
  WHERE t.schemaname = 'public'
    AND NOT (
      has_table_privilege('service_role', format('%I.%I', t.schemaname, t.tablename), 'SELECT')
      AND has_table_privilege('service_role', format('%I.%I', t.schemaname, t.tablename), 'INSERT')
      AND has_table_privilege('service_role', format('%I.%I', t.schemaname, t.tablename), 'UPDATE')
      AND has_table_privilege('service_role', format('%I.%I', t.schemaname, t.tablename), 'DELETE')
    );
  IF actual <> 0 THEN
    RAISE EXCEPTION 'recovery verification failed: service_role lacks CRUD privileges on % public tables', actual;
  END IF;

  SELECT count(*) INTO actual
  FROM information_schema.sequences s
  WHERE s.sequence_schema = 'public'
    AND NOT (
      has_sequence_privilege('service_role', format('%I.%I', s.sequence_schema, s.sequence_name), 'USAGE')
      AND has_sequence_privilege('service_role', format('%I.%I', s.sequence_schema, s.sequence_name), 'SELECT')
      AND has_sequence_privilege('service_role', format('%I.%I', s.sequence_schema, s.sequence_name), 'UPDATE')
    );
  IF actual <> 0 THEN
    RAISE EXCEPTION 'recovery verification failed: service_role lacks privileges on % public sequences', actual;
  END IF;

  SELECT count(*) INTO actual
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname = 'resource_reading_progress'
    AND c.relrowsecurity;
  IF actual <> 1 THEN
    RAISE EXCEPTION 'recovery verification failed: reading progress RLS is not enabled';
  END IF;

  SELECT count(*) INTO actual
  FROM information_schema.role_table_grants
  WHERE grantee IN ('anon', 'authenticated')
    AND table_schema = 'public'
    AND table_name = 'resource_reading_progress';
  IF actual <> 0 THEN
    RAISE EXCEPTION 'recovery verification failed: browser roles retained % grants on reading progress', actual;
  END IF;

  SELECT count(*) INTO actual
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname = 'resource_read_later'
    AND c.relrowsecurity;
  IF actual <> 1 THEN
    RAISE EXCEPTION 'recovery verification failed: Read Later RLS is not enabled';
  END IF;

  SELECT count(*) INTO actual
  FROM information_schema.role_table_grants
  WHERE grantee IN ('anon', 'authenticated')
    AND table_schema = 'public'
    AND table_name = 'resource_read_later';
  IF actual <> 0 THEN
    RAISE EXCEPTION 'recovery verification failed: browser roles retained % grants on Read Later', actual;
  END IF;

  SELECT count(*) INTO actual
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename = 'resource_read_later'
    AND (
      'anon'::name = ANY(roles)
      OR 'authenticated'::name = ANY(roles)
      OR 'public'::name = ANY(roles)
    );
  IF actual <> 0 THEN
    RAISE EXCEPTION 'recovery verification failed: browser Read Later RLS policy detected';
  END IF;

  SELECT count(*) INTO actual
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname = 'resource_favorites'
    AND c.relrowsecurity;
  IF actual <> 1 THEN
    RAISE EXCEPTION 'recovery verification failed: Favorites RLS is not enabled';
  END IF;

  SELECT count(*) INTO actual
  FROM information_schema.role_table_grants
  WHERE grantee IN ('anon', 'authenticated')
    AND table_schema = 'public'
    AND table_name = 'resource_favorites';
  IF actual <> 0 THEN
    RAISE EXCEPTION 'recovery verification failed: browser roles retained % grants on Favorites', actual;
  END IF;

  SELECT count(*) INTO actual
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename = 'resource_favorites'
    AND (
      'anon'::name = ANY(roles)
      OR 'authenticated'::name = ANY(roles)
      OR 'public'::name = ANY(roles)
    );
  IF actual <> 0 THEN
    RAISE EXCEPTION 'recovery verification failed: browser Favorites RLS policy detected';
  END IF;

  SELECT count(*) INTO actual
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname = ANY (ARRAY['resource_collections', 'resource_collection_items'])
    AND c.relrowsecurity;
  IF actual <> 2 THEN
    RAISE EXCEPTION 'recovery verification failed: Collections RLS is not enabled on both tables';
  END IF;

  SELECT count(*) INTO actual
  FROM information_schema.role_table_grants
  WHERE grantee IN ('anon', 'authenticated')
    AND table_schema = 'public'
    AND table_name = ANY (ARRAY['resource_collections', 'resource_collection_items']);
  IF actual <> 0 THEN
    RAISE EXCEPTION 'recovery verification failed: browser roles retained % grants on Collections', actual;
  END IF;

  SELECT count(*) INTO actual
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename = ANY (ARRAY['resource_collections', 'resource_collection_items'])
    AND (
      'anon'::name = ANY(roles)
      OR 'authenticated'::name = ANY(roles)
      OR 'public'::name = ANY(roles)
    );
  IF actual <> 0 THEN
    RAISE EXCEPTION 'recovery verification failed: browser Collections RLS policy detected';
  END IF;

  SELECT count(*) INTO actual FROM storage.buckets;
  IF actual <> 1 THEN
    RAISE EXCEPTION 'recovery verification failed: expected one R1 storage bucket, got %', actual;
  END IF;

  SELECT public INTO bucket_public
  FROM storage.buckets
  WHERE id = 'knowledge-private';
  IF bucket_public IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'recovery verification failed: knowledge-private bucket must be private';
  END IF;
END
$$;

SELECT 'Nexgen recovery database verification: PASS' AS result;
