\set ON_ERROR_STOP on

DO $$
DECLARE
  submitter uuid := gen_random_uuid();
  reviewer uuid := gen_random_uuid();
  external_id uuid;
  owned_id uuid;
  actual integer;
  status_value public.resource_status;
BEGIN
  IF to_regprocedure('public.review_resource_submission_with_rights(uuid,uuid,text,text,public.resource_rights_status,text,text,boolean)') is null THEN
    RAISE EXCEPTION 'R1.10 verification failed: rights-aware review function missing';
  END IF;

  IF has_function_privilege('anon', 'public.review_resource_submission_with_rights(uuid,uuid,text,text,public.resource_rights_status,text,text,boolean)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.review_resource_submission_with_rights(uuid,uuid,text,text,public.resource_rights_status,text,text,boolean)', 'EXECUTE') THEN
    RAISE EXCEPTION 'R1.10 verification failed: browser execute grant detected';
  END IF;
  IF NOT has_function_privilege('service_role', 'public.review_resource_submission_with_rights(uuid,uuid,text,text,public.resource_rights_status,text,text,boolean)', 'EXECUTE') THEN
    RAISE EXCEPTION 'R1.10 verification failed: service_role execute grant missing';
  END IF;

  INSERT INTO public.users(id, telegram_user_id, first_name)
  VALUES
    (submitter, 'r110_submitter', 'Submitter'),
    (reviewer, 'r110_reviewer', 'Reviewer');

  external_id := public.create_resource_submission(
    submitter,
    'article',
    'External rights proof',
    null,
    'https://example.com/submitted-source',
    'Submitted Creator',
    null,
    null,
    'en',
    '{}'::uuid[]
  );

  BEGIN
    PERFORM public.review_resource_submission(external_id, reviewer, 'approve', null);
    RAISE EXCEPTION 'R1.10 verification failed: legacy approve bypassed rights workflow';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'R1.10 verification failed:%' THEN RAISE; END IF;
    IF SQLERRM NOT LIKE '%resource_review_rights_required%' THEN
      RAISE EXCEPTION 'R1.10 verification failed: unexpected legacy approve error: %', SQLERRM;
    END IF;
  END;

  BEGIN
    PERFORM public.review_resource_submission_with_rights(
      external_id, reviewer, 'approve', null,
      'external', 'https://example.com/original', 'Original Creator', false
    );
    RAISE EXCEPTION 'R1.10 verification failed: unverified approval unexpectedly succeeded';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'R1.10 verification failed:%' THEN RAISE; END IF;
    IF SQLERRM NOT LIKE '%resource_review_rights_verification_required%' THEN
      RAISE EXCEPTION 'R1.10 verification failed: unexpected verification error: %', SQLERRM;
    END IF;
  END;

  BEGIN
    PERFORM public.review_resource_submission_with_rights(
      external_id, reviewer, 'approve', null,
      'licensed', null, 'Original Creator', true
    );
    RAISE EXCEPTION 'R1.10 verification failed: non-owned approval without source unexpectedly succeeded';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'R1.10 verification failed:%' THEN RAISE; END IF;
  END;

  BEGIN
    PERFORM public.review_resource_submission_with_rights(
      external_id, reviewer, 'approve', null,
      'open_license', 'javascript:alert(1)', 'Original Creator', true
    );
    RAISE EXCEPTION 'R1.10 verification failed: invalid rights source unexpectedly succeeded';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'R1.10 verification failed:%' THEN RAISE; END IF;
  END;

  status_value := public.review_resource_submission_with_rights(
    external_id,
    reviewer,
    'approve',
    null,
    'open_license',
    'https://example.com/original',
    'Original Creator',
    true
  );
  IF status_value <> 'published' THEN
    RAISE EXCEPTION 'R1.10 verification failed: valid external approval did not publish';
  END IF;

  SELECT count(*) INTO actual
  FROM public.resources
  WHERE id = external_id
    AND status = 'published'
    AND visibility = 'members'
    AND rights_status = 'open_license'
    AND source_url = 'https://example.com/original'
    AND original_creator = 'Original Creator'
    AND last_verified_at is not null
    AND published_at is not null
    AND reviewed_by_user_id = reviewer;
  IF actual <> 1 THEN
    RAISE EXCEPTION 'R1.10 verification failed: external attribution metadata mismatch';
  END IF;

  SELECT count(*) INTO actual
  FROM public.audit_logs
  WHERE actor_user_id = reviewer
    AND target_id = external_id::text
    AND action = 'knowledge.resource.review'
    AND after_data->>'rightsStatus' = 'open_license'
    AND after_data->>'rightsVerifiedAt' is not null;
  IF actual <> 1 THEN
    RAISE EXCEPTION 'R1.10 verification failed: rights verification audit metadata missing';
  END IF;

  owned_id := public.create_resource_submission(
    submitter,
    'pdf',
    'Owned rights proof',
    null,
    'https://example.com/submitted-owned-source',
    'Nexgen',
    null,
    null,
    'en',
    '{}'::uuid[]
  );

  status_value := public.review_resource_submission_with_rights(
    owned_id,
    reviewer,
    'approve',
    null,
    'owned',
    null,
    'Nexgen',
    true
  );
  IF status_value <> 'published' THEN
    RAISE EXCEPTION 'R1.10 verification failed: owned approval did not publish';
  END IF;

  SELECT count(*) INTO actual
  FROM public.resources
  WHERE id = owned_id
    AND status = 'published'
    AND rights_status = 'owned'
    AND source_url is null
    AND original_creator = 'Nexgen'
    AND last_verified_at is not null;
  IF actual <> 1 THEN
    RAISE EXCEPTION 'R1.10 verification failed: owned rights invariant mismatch';
  END IF;

  BEGIN
    INSERT INTO public.resources(
      type, title, rights_status, status, visibility, last_verified_at, published_at
    ) VALUES (
      'article', 'Invalid direct publish', 'external', 'published', 'members', null, now()
    );
    RAISE EXCEPTION 'R1.10 verification failed: direct publish without rights metadata unexpectedly succeeded';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;

  BEGIN
    INSERT INTO public.resources(
      type, title, rights_status, status, visibility, source_url, last_verified_at, published_at
    ) VALUES (
      'article', 'Invalid source publish', 'external', 'published', 'members', null, now(), now()
    );
    RAISE EXCEPTION 'R1.10 verification failed: external direct publish without source unexpectedly succeeded';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;
END
$$;

SELECT 'R1.10 Rights and attribution verification: PASS' AS result;
