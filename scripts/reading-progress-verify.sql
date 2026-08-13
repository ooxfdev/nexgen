\set ON_ERROR_STOP on

DO $$
DECLARE
  actual integer;
  generated_state text;
BEGIN
  SELECT count(*) INTO actual
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname = 'resource_reading_progress'
    AND c.relrowsecurity;

  IF actual <> 1 THEN
    RAISE EXCEPTION 'reading progress verification failed: RLS is not enabled';
  END IF;

  SELECT count(*) INTO actual
  FROM information_schema.role_table_grants
  WHERE grantee IN ('anon', 'authenticated')
    AND table_schema = 'public'
    AND table_name = 'resource_reading_progress';

  IF actual <> 0 THEN
    RAISE EXCEPTION 'reading progress verification failed: browser table grants detected';
  END IF;

  SELECT count(*) INTO actual
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename = 'resource_reading_progress'
    AND (
      'anon'::name = ANY(roles)
      OR 'authenticated'::name = ANY(roles)
      OR 'public'::name = ANY(roles)
    );

  IF actual <> 0 THEN
    RAISE EXCEPTION 'reading progress verification failed: browser RLS policy detected';
  END IF;

  SELECT is_generated INTO generated_state
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'resource_reading_progress'
    AND column_name = 'progress_percent';

  IF generated_state IS DISTINCT FROM 'ALWAYS' THEN
    RAISE EXCEPTION 'reading progress verification failed: progress_percent must be generated';
  END IF;

  SELECT count(*) INTO actual
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'resource_reading_progress'
    AND column_name IN ('user_id', 'resource_id', 'current_page', 'total_pages', 'progress_percent', 'last_read_at');

  IF actual <> 6 THEN
    RAISE EXCEPTION 'reading progress verification failed: required columns are missing';
  END IF;
END
$$;

SELECT 'R1.4 reading progress privacy boundary: PASS' AS result;
