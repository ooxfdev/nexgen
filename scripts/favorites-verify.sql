\set ON_ERROR_STOP on

DO $$
DECLARE
  actual integer;
BEGIN
  SELECT count(*) INTO actual
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname = 'resource_favorites'
    AND c.relrowsecurity;

  IF actual <> 1 THEN
    RAISE EXCEPTION 'favorites verification failed: RLS is not enabled';
  END IF;

  SELECT count(*) INTO actual
  FROM information_schema.role_table_grants
  WHERE grantee IN ('anon', 'authenticated')
    AND table_schema = 'public'
    AND table_name = 'resource_favorites';

  IF actual <> 0 THEN
    RAISE EXCEPTION 'favorites verification failed: browser table grants detected';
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
    RAISE EXCEPTION 'favorites verification failed: browser RLS policy detected';
  END IF;

  SELECT count(*) INTO actual
  FROM information_schema.table_constraints tc
  JOIN information_schema.key_column_usage kcu
    ON tc.constraint_name = kcu.constraint_name
    AND tc.constraint_schema = kcu.constraint_schema
  WHERE tc.table_schema = 'public'
    AND tc.table_name = 'resource_favorites'
    AND tc.constraint_type = 'PRIMARY KEY'
    AND kcu.column_name IN ('user_id', 'resource_id');

  IF actual <> 2 THEN
    RAISE EXCEPTION 'favorites verification failed: composite primary key is missing';
  END IF;

  SELECT count(*) INTO actual
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'resource_favorites'
    AND column_name IN ('user_id', 'resource_id', 'favorited_at');

  IF actual <> 3 THEN
    RAISE EXCEPTION 'favorites verification failed: required columns are missing';
  END IF;
END
$$;

SELECT 'R1.6 Favorites privacy boundary: PASS' AS result;
