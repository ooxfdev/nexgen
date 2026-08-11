\set ON_ERROR_STOP on

DO $$
DECLARE
  actual integer;
  visibility_definition text;
BEGIN
  SELECT count(*) INTO actual
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname = ANY (ARRAY['resource_collections', 'resource_collection_items'])
    AND c.relrowsecurity;

  IF actual <> 2 THEN
    RAISE EXCEPTION 'collections verification failed: RLS is not enabled on both tables';
  END IF;

  SELECT count(*) INTO actual
  FROM information_schema.role_table_grants
  WHERE grantee IN ('anon', 'authenticated')
    AND table_schema = 'public'
    AND table_name = ANY (ARRAY['resource_collections', 'resource_collection_items']);

  IF actual <> 0 THEN
    RAISE EXCEPTION 'collections verification failed: browser table grants detected';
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
    RAISE EXCEPTION 'collections verification failed: browser RLS policy detected';
  END IF;

  SELECT pg_get_constraintdef(oid) INTO visibility_definition
  FROM pg_constraint
  WHERE conname = 'resource_collections_visibility_check'
    AND conrelid = 'public.resource_collections'::regclass;

  IF visibility_definition IS NULL
     OR visibility_definition NOT LIKE '%private%'
     OR visibility_definition NOT LIKE '%unlisted%'
     OR visibility_definition NOT LIKE '%public%' THEN
    RAISE EXCEPTION 'collections verification failed: visibility constraint is incomplete';
  END IF;

  SELECT count(*) INTO actual
  FROM information_schema.table_constraints tc
  JOIN information_schema.key_column_usage kcu
    ON tc.constraint_name = kcu.constraint_name
    AND tc.constraint_schema = kcu.constraint_schema
  WHERE tc.table_schema = 'public'
    AND tc.table_name = 'resource_collection_items'
    AND tc.constraint_type = 'PRIMARY KEY'
    AND kcu.column_name IN ('collection_id', 'resource_id');

  IF actual <> 2 THEN
    RAISE EXCEPTION 'collections verification failed: collection item composite primary key is missing';
  END IF;

  SELECT count(*) INTO actual
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'resource_collections'
    AND column_name IN (
      'id', 'user_id', 'title', 'description', 'visibility', 'created_at', 'updated_at'
    );

  IF actual <> 7 THEN
    RAISE EXCEPTION 'collections verification failed: collection columns are incomplete';
  END IF;

  SELECT count(*) INTO actual
  FROM pg_trigger
  WHERE NOT tgisinternal
    AND tgrelid IN (
      'public.resource_collections'::regclass,
      'public.resource_collection_items'::regclass
    )
    AND tgname IN (
      'resource_collections_set_updated_at',
      'resource_collection_items_touch_collection'
    );

  IF actual <> 2 THEN
    RAISE EXCEPTION 'collections verification failed: timestamp maintenance triggers are incomplete';
  END IF;
END
$$;

SELECT 'R1.7 Collections privacy boundary: PASS' AS result;
