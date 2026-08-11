\set ON_ERROR_STOP on

DO $$
DECLARE
  submitter uuid := gen_random_uuid();
  other_user uuid := gen_random_uuid();
  reviewer uuid := gen_random_uuid();
  category uuid := gen_random_uuid();
  tag uuid := gen_random_uuid();
  v_resource_id uuid;
  v_rejected_id uuid;
  actual integer;
  current_status public.resource_status;
BEGIN
  SELECT count(*) INTO actual
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'resources'
    AND column_name = ANY (ARRAY[
      'submitted_at',
      'reviewed_at',
      'reviewed_by_user_id',
      'review_note'
    ]);
  IF actual <> 4 THEN
    RAISE EXCEPTION 'R1.8 verification failed: review metadata columns are incomplete';
  END IF;

  SELECT count(*) INTO actual
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname = ANY (ARRAY[
      'create_resource_submission',
      'revise_resource_submission',
      'review_resource_submission'
    ])
    AND p.prosecdef;
  IF actual <> 3 THEN
    RAISE EXCEPTION 'R1.8 verification failed: submission functions are not all SECURITY DEFINER';
  END IF;

  SELECT count(*) INTO actual
  FROM information_schema.routine_privileges
  WHERE routine_schema = 'public'
    AND routine_name = ANY (ARRAY[
      'create_resource_submission',
      'revise_resource_submission',
      'review_resource_submission'
    ])
    AND grantee IN ('PUBLIC', 'anon', 'authenticated');
  IF actual <> 0 THEN
    RAISE EXCEPTION 'R1.8 verification failed: browser/public function execute grants detected: %', actual;
  END IF;

  SELECT count(*) INTO actual
  FROM information_schema.role_table_grants
  WHERE table_schema = 'public'
    AND table_name IN ('resources', 'resource_tag_links')
    AND grantee IN ('anon', 'authenticated');
  IF actual <> 0 THEN
    RAISE EXCEPTION 'R1.8 verification failed: browser table grants detected on Resource submission storage';
  END IF;

  INSERT INTO public.users(id, telegram_user_id, first_name)
  VALUES
    (submitter, 'r18_submitter', 'Submitter'),
    (other_user, 'r18_other', 'Other'),
    (reviewer, 'r18_reviewer', 'Reviewer');

  INSERT INTO public.resource_categories(id, slug, name)
  VALUES (category, 'r18-category', 'R1.8 Category');
  INSERT INTO public.resource_tags(id, slug, name)
  VALUES (tag, 'r18-tag', 'R1.8 Tag');

  v_resource_id := public.create_resource_submission(
    submitter,
    'website',
    'R1.8 Resource',
    'Submission workflow proof',
    'https://example.com/r18',
    'Example Creator',
    null,
    category,
    'en',
    ARRAY[tag]
  );

  SELECT count(*) INTO actual
  FROM public.resources r
  WHERE r.id = v_resource_id
    AND r.created_by_user_id = submitter
    AND r.status = 'pending_review'
    AND r.visibility = 'reviewers'
    AND r.rights_status = 'external'
    AND r.submitted_at is not null
    AND r.reviewed_at is null
    AND r.reviewed_by_user_id is null
    AND r.review_note is null
    AND r.published_at is null;
  IF actual <> 1 THEN
    RAISE EXCEPTION 'R1.8 verification failed: new submission invariant mismatch';
  END IF;

  SELECT count(*) INTO actual
  FROM public.resource_tag_links rtl
  WHERE rtl.resource_id = v_resource_id AND rtl.tag_id = tag;
  IF actual <> 1 THEN
    RAISE EXCEPTION 'R1.8 verification failed: submission tag was not persisted atomically';
  END IF;

  BEGIN
    PERFORM public.review_resource_submission(v_resource_id, reviewer, 'needs_changes', null);
    RAISE EXCEPTION 'R1.8 verification failed: needs_changes without note unexpectedly succeeded';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'R1.8 verification failed:%' THEN RAISE; END IF;
  END;

  current_status := public.review_resource_submission(
    v_resource_id,
    reviewer,
    'needs_changes',
    'Clarify the source description.'
  );
  IF current_status <> 'needs_changes' THEN
    RAISE EXCEPTION 'R1.8 verification failed: needs_changes transition mismatch';
  END IF;

  BEGIN
    PERFORM public.review_resource_submission(v_resource_id, reviewer, 'approve', null);
    RAISE EXCEPTION 'R1.8 verification failed: double review unexpectedly succeeded';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'R1.8 verification failed:%' THEN RAISE; END IF;
  END;

  BEGIN
    PERFORM public.revise_resource_submission(
      v_resource_id,
      other_user,
      'website',
      'Forged revision',
      null,
      'https://example.com/forged',
      null,
      null,
      category,
      'en',
      ARRAY[tag]
    );
    RAISE EXCEPTION 'R1.8 verification failed: wrong-owner revision unexpectedly succeeded';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'R1.8 verification failed:%' THEN RAISE; END IF;
  END;

  PERFORM public.revise_resource_submission(
    v_resource_id,
    submitter,
    'article',
    'R1.8 Resource Revised',
    'Revised after moderator feedback',
    'https://example.com/r18-revised',
    'Example Creator',
    null,
    category,
    'en',
    ARRAY[tag]
  );

  SELECT count(*) INTO actual
  FROM public.resources r
  WHERE r.id = v_resource_id
    AND r.created_by_user_id = submitter
    AND r.type = 'article'
    AND r.status = 'pending_review'
    AND r.visibility = 'reviewers'
    AND r.reviewed_at is null
    AND r.reviewed_by_user_id is null
    AND r.review_note is null
    AND r.published_at is null;
  IF actual <> 1 THEN
    RAISE EXCEPTION 'R1.8 verification failed: owner resubmission invariant mismatch';
  END IF;

  current_status := public.review_resource_submission_with_rights(
    v_resource_id,
    reviewer,
    'approve',
    null,
    'external',
    'https://example.com/r18-revised',
    'Example Creator',
    true
  );
  IF current_status <> 'published' THEN
    RAISE EXCEPTION 'R1.8 verification failed: approve did not publish';
  END IF;

  SELECT count(*) INTO actual
  FROM public.resources r
  WHERE r.id = v_resource_id
    AND r.status = 'published'
    AND r.visibility = 'members'
    AND r.published_at is not null
    AND r.last_verified_at is not null
    AND r.reviewed_at is not null
    AND r.reviewed_by_user_id = reviewer;
  IF actual <> 1 THEN
    RAISE EXCEPTION 'R1.8 verification failed: published Resource invariant mismatch';
  END IF;

  v_rejected_id := public.create_resource_submission(
    submitter,
    'website',
    'Rejected Resource',
    null,
    'https://example.com/rejected',
    null,
    null,
    null,
    'en',
    '{}'::uuid[]
  );
  current_status := public.review_resource_submission(
    v_rejected_id,
    reviewer,
    'reject',
    'Not suitable for the Library.'
  );
  IF current_status <> 'rejected' THEN
    RAISE EXCEPTION 'R1.8 verification failed: reject transition mismatch';
  END IF;

  SELECT count(*) INTO actual
  FROM public.resources r
  WHERE r.id = v_rejected_id
    AND r.status = 'rejected'
    AND r.visibility = 'reviewers'
    AND r.published_at is null
    AND r.review_note is not null;
  IF actual <> 1 THEN
    RAISE EXCEPTION 'R1.8 verification failed: rejected Resource leaked publication state';
  END IF;

  SELECT count(*) INTO actual
  FROM public.audit_logs a
  WHERE a.actor_user_id = reviewer
    AND a.action = 'knowledge.resource.review'
    AND a.target_type = 'resource'
    AND a.target_id IN (v_resource_id::text, v_rejected_id::text);
  IF actual <> 3 THEN
    RAISE EXCEPTION 'R1.8 verification failed: expected 3 immutable review audit entries, got %', actual;
  END IF;
END
$$;

SELECT 'R1.8 Resource submission verification: PASS' AS result;
