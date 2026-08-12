\set ON_ERROR_STOP on

DO $$
DECLARE
  missing_tables integer;
  missing_sequences integer;
BEGIN
  IF NOT has_schema_privilege('service_role', 'public', 'USAGE') THEN
    RAISE EXCEPTION 'server role privilege verification failed: service_role lacks USAGE on public schema';
  END IF;

  SELECT count(*) INTO missing_tables
  FROM pg_tables t
  WHERE t.schemaname = 'public'
    AND NOT (
      has_table_privilege('service_role', format('%I.%I', t.schemaname, t.tablename), 'SELECT')
      AND has_table_privilege('service_role', format('%I.%I', t.schemaname, t.tablename), 'INSERT')
      AND has_table_privilege('service_role', format('%I.%I', t.schemaname, t.tablename), 'UPDATE')
      AND has_table_privilege('service_role', format('%I.%I', t.schemaname, t.tablename), 'DELETE')
    );
  IF missing_tables <> 0 THEN
    RAISE EXCEPTION 'server role privilege verification failed: service_role lacks CRUD privileges on % public tables', missing_tables;
  END IF;

  SELECT count(*) INTO missing_sequences
  FROM information_schema.sequences s
  WHERE s.sequence_schema = 'public'
    AND NOT (
      has_sequence_privilege('service_role', format('%I.%I', s.sequence_schema, s.sequence_name), 'USAGE')
      AND has_sequence_privilege('service_role', format('%I.%I', s.sequence_schema, s.sequence_name), 'SELECT')
      AND has_sequence_privilege('service_role', format('%I.%I', s.sequence_schema, s.sequence_name), 'UPDATE')
    );
  IF missing_sequences <> 0 THEN
    RAISE EXCEPTION 'server role privilege verification failed: service_role lacks privileges on % public sequences', missing_sequences;
  END IF;
END
$$;

SELECT 'Nexgen server role privilege verification: PASS' AS result;
