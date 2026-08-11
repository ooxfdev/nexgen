\set ON_ERROR_STOP on

DO $$
DECLARE
  actual integer;
  is_public boolean;
  max_bytes bigint;
  mime_types text[];
BEGIN
  SELECT count(*) INTO actual
  FROM storage.buckets
  WHERE id = 'knowledge-private';

  IF actual <> 1 THEN
    RAISE EXCEPTION 'private PDF verification failed: expected knowledge-private bucket';
  END IF;

  SELECT public, file_size_limit, allowed_mime_types
    INTO is_public, max_bytes, mime_types
  FROM storage.buckets
  WHERE id = 'knowledge-private';

  IF is_public IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'private PDF verification failed: bucket must not be public';
  END IF;
  IF max_bytes <> 52428800 THEN
    RAISE EXCEPTION 'private PDF verification failed: unexpected file-size limit %', max_bytes;
  END IF;
  IF NOT ('application/pdf' = ANY(mime_types)) THEN
    RAISE EXCEPTION 'private PDF verification failed: PDF MIME type is not enforced';
  END IF;

  SELECT count(*) INTO actual
  FROM pg_policies
  WHERE schemaname = 'storage'
    AND tablename = 'objects'
    AND cmd IN ('SELECT', 'ALL')
    AND (
      'anon'::name = ANY(roles)
      OR 'authenticated'::name = ANY(roles)
      OR 'public'::name = ANY(roles)
    );

  IF actual <> 0 THEN
    RAISE EXCEPTION 'private PDF verification failed: browser storage read policy detected';
  END IF;

  SELECT count(*) INTO actual
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'storage'
    AND c.relname = 'objects'
    AND c.relrowsecurity;

  IF actual <> 1 THEN
    RAISE EXCEPTION 'private PDF verification failed: storage.objects RLS is not enabled';
  END IF;
END
$$;

SELECT 'R1.3 private PDF storage access boundary: PASS' AS result;
