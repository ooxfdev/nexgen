\set ON_ERROR_STOP on

DO $$
DECLARE
  actual integer;
  primary_key_columns text[];
  status_constraint text;
BEGIN
  SELECT count(*) INTO actual
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname = 'resource_read_later'
    AND c.relrowsecurity;

  IF actual <> 1 THEN
    RAISE EXCEPTION 'read later verification failed: RLS is not enabled';
  END IF;

  SELECT count(*) INTO actual
  FROM information_schema.role_table_grants
  WHERE grantee IN ('anon', 'authenticated')
    AND table_schema = 'public'
    AND table_name = 'resource_read_later';

  IF actual <> 0 THEN
    RAISE EXCEPTION 'read later verification failed: browser table grants detected';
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
    RAISE EXCEPTION 'read later verification failed: browser RLS policy detected';
  END IF;

  SELECT array_agg(a.attname ORDER BY k.ordinality)
  INTO primary_key_columns
  FROM pg_constraint c
  JOIN pg_class t ON t.oid = c.conrelid
  JOIN pg_namespace n ON n.oid = t.relnamespace
  JOIN unnest(c.conkey) WITH ORDINALITY AS k(attnum, ordinality) ON true
  JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = k.attnum
  WHERE n.nspname = 'public'
    AND t.relname = 'resource_read_later'
    AND c.contype = 'p';

  IF primary_key_columns IS DISTINCT FROM ARRAY['user_id', 'resource_id']::text[] THEN
    RAISE EXCEPTION 'read later verification failed: owner/resource composite primary key is missing';
  END IF;

  SELECT pg_get_constraintdef(c.oid)
  INTO status_constraint
  FROM pg_constraint c
  JOIN pg_class t ON t.oid = c.conrelid
  JOIN pg_namespace n ON n.oid = t.relnamespace
  WHERE n.nspname = 'public'
    AND t.relname = 'resource_read_later'
    AND c.conname = 'resource_read_later_status_valid';

  IF status_constraint IS NULL
    OR status_constraint NOT LIKE '%unread%'
    OR status_constraint NOT LIKE '%reading%'
    OR status_constraint NOT LIKE '%completed%'
    OR status_constraint NOT LIKE '%archived%'
  THEN
    RAISE EXCEPTION 'read later verification failed: required status constraint is missing';
  END IF;

  SELECT count(*) INTO actual
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'resource_read_later'
    AND column_name IN (
      'user_id',
      'resource_id',
      'status',
      'saved_at',
      'status_changed_at',
      'created_at',
      'updated_at'
    );

  IF actual <> 7 THEN
    RAISE EXCEPTION 'read later verification failed: required columns are missing';
  END IF;
END
$$;

SELECT 'R1.5 Read Later privacy boundary: PASS' AS result;
