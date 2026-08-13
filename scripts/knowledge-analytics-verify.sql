\set ON_ERROR_STOP on

DO $$
DECLARE
  v_member_one uuid := gen_random_uuid();
  v_member_two uuid := gen_random_uuid();
  v_reviewer uuid := gen_random_uuid();
  v_category_id uuid := gen_random_uuid();
  v_resource_id uuid := gen_random_uuid();
  v_owned_resource_id uuid := gen_random_uuid();
  v_report_one jsonb;
  v_report_duplicate jsonb;
  v_report_two jsonb;
  v_summary jsonb;
  v_reviewed integer;
  v_actual integer;
BEGIN
  IF to_regclass('public.resource_broken_link_reports') is null THEN
    RAISE EXCEPTION 'R1.11 verification failed: broken-link report table missing';
  END IF;

  SELECT count(*) INTO v_actual
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname = 'resource_broken_link_reports'
    AND c.relrowsecurity;
  IF v_actual <> 1 THEN
    RAISE EXCEPTION 'R1.11 verification failed: broken-link report RLS missing';
  END IF;

  IF has_function_privilege('anon', 'public.create_resource_broken_link_report(uuid,uuid)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.create_resource_broken_link_report(uuid,uuid)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.review_resource_broken_link_reports(uuid,uuid,text,text)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.review_resource_broken_link_reports(uuid,uuid,text,text)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.knowledge_analytics_summary_v1(integer)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.knowledge_analytics_summary_v1(integer)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.list_open_resource_broken_link_reports_v1(integer)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.list_open_resource_broken_link_reports_v1(integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'R1.11 verification failed: browser analytics function execute grant detected';
  END IF;

  IF NOT has_function_privilege('service_role', 'public.create_resource_broken_link_report(uuid,uuid)', 'EXECUTE')
    OR NOT has_function_privilege('service_role', 'public.review_resource_broken_link_reports(uuid,uuid,text,text)', 'EXECUTE')
    OR NOT has_function_privilege('service_role', 'public.knowledge_analytics_summary_v1(integer)', 'EXECUTE')
    OR NOT has_function_privilege('service_role', 'public.list_open_resource_broken_link_reports_v1(integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'R1.11 verification failed: service-role analytics grant missing';
  END IF;

  SELECT count(*) INTO v_actual
  FROM information_schema.role_table_grants
  WHERE table_schema = 'public'
    AND table_name IN ('resource_broken_link_reports', 'activity_events')
    AND grantee IN ('anon', 'authenticated');
  IF v_actual <> 0 THEN
    RAISE EXCEPTION 'R1.11 verification failed: browser table grant detected: %', v_actual;
  END IF;

  INSERT INTO public.users(id, telegram_user_id, first_name)
  VALUES
    (v_member_one, 'r111_member_one', 'Member One'),
    (v_member_two, 'r111_member_two', 'Member Two'),
    (v_reviewer, 'r111_reviewer', 'Reviewer');

  INSERT INTO public.resource_categories(id, slug, name)
  VALUES (v_category_id, 'risk-management-r111', 'Risk Management R1.11');

  INSERT INTO public.resources(
    id, type, title, source_url, original_creator, category_id, language,
    rights_status, status, visibility, last_verified_at, published_at
  ) VALUES
    (
      v_resource_id,
      'website',
      'R1.11 External Resource',
      'https://example.com/r111',
      'Example Creator',
      v_category_id,
      'en',
      'external',
      'published',
      'members',
      now(),
      now()
    ),
    (
      v_owned_resource_id,
      'guide',
      'R1.11 Owned Resource',
      null,
      'Nexgen',
      v_category_id,
      'en',
      'owned',
      'published',
      'members',
      now(),
      now()
    );

  v_report_one := public.create_resource_broken_link_report(v_member_one, v_resource_id);
  IF coalesce((v_report_one->>'created')::boolean, false) is not true THEN
    RAISE EXCEPTION 'R1.11 verification failed: first report was not created';
  END IF;

  v_report_duplicate := public.create_resource_broken_link_report(v_member_one, v_resource_id);
  IF coalesce((v_report_duplicate->>'created')::boolean, true) is not false THEN
    RAISE EXCEPTION 'R1.11 verification failed: duplicate open report was created';
  END IF;

  v_report_two := public.create_resource_broken_link_report(v_member_two, v_resource_id);
  IF coalesce((v_report_two->>'created')::boolean, false) is not true THEN
    RAISE EXCEPTION 'R1.11 verification failed: second member report was not created';
  END IF;

  SELECT count(*) INTO v_actual
  FROM public.resource_broken_link_reports br
  WHERE br.resource_id = v_resource_id
    AND br.status = 'open';
  IF v_actual <> 2 THEN
    RAISE EXCEPTION 'R1.11 verification failed: expected two open reports, got %', v_actual;
  END IF;

  SELECT count(*) INTO v_actual
  FROM public.activity_events a
  WHERE a.event_type = 'knowledge.resource.broken_link_reported'
    AND a.payload->>'resourceId' = v_resource_id::text;
  IF v_actual <> 2 THEN
    RAISE EXCEPTION 'R1.11 verification failed: duplicate report polluted activity events';
  END IF;

  BEGIN
    PERFORM public.create_resource_broken_link_report(v_member_one, v_owned_resource_id);
    RAISE EXCEPTION 'R1.11 verification failed: owned/no-source resource accepted a broken-link report';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'R1.11 verification failed:%' THEN RAISE; END IF;
  END;

  INSERT INTO public.activity_events(user_id, event_type, payload)
  VALUES
    (
      v_member_one,
      'knowledge.search.performed',
      jsonb_build_object(
        'queryPresent', true,
        'page', 1,
        'type', 'website',
        'category', null,
        'tag', null
      )
    ),
    (v_member_one, 'knowledge.resource.opened', jsonb_build_object('resourceId', v_resource_id)),
    (v_member_one, 'knowledge.resource.saved', jsonb_build_object('resourceId', v_resource_id, 'saveKind', 'favorite')),
    (v_member_one, 'knowledge.resource.completed', jsonb_build_object('resourceId', v_resource_id));

  INSERT INTO public.activity_events(user_id, event_type, payload)
  VALUES (v_member_one, 'knowledge.resource.completed', jsonb_build_object('resourceId', v_resource_id))
  ON CONFLICT DO NOTHING;

  SELECT count(*) INTO v_actual
  FROM public.activity_events a
  WHERE a.user_id = v_member_one
    AND a.event_type = 'knowledge.resource.completed'
    AND a.payload->>'resourceId' = v_resource_id::text;
  IF v_actual <> 1 THEN
    RAISE EXCEPTION 'R1.11 verification failed: completion dedupe invariant mismatch';
  END IF;

  SELECT count(*) INTO v_actual
  FROM public.activity_events a
  WHERE a.event_type = 'knowledge.search.performed'
    AND a.payload ? 'query';
  IF v_actual <> 0 THEN
    RAISE EXCEPTION 'R1.11 verification failed: raw search query key detected';
  END IF;

  v_summary := public.knowledge_analytics_summary_v1(30);
  IF (v_summary->>'searches')::integer <> 1
    OR (v_summary->>'resourceOpens')::integer <> 1
    OR (v_summary->>'saves')::integer <> 1
    OR (v_summary->>'completions')::integer <> 1
    OR (v_summary->>'brokenLinkReports')::integer <> 2
    OR (v_summary->>'openBrokenLinkReports')::integer <> 2 THEN
    RAISE EXCEPTION 'R1.11 verification failed: analytics summary counts mismatch: %', v_summary;
  END IF;

  IF v_summary->'popularCategories'->0->>'slug' <> 'risk-management-r111' THEN
    RAISE EXCEPTION 'R1.11 verification failed: popular category aggregation mismatch: %', v_summary->'popularCategories';
  END IF;

  SELECT count(*) INTO v_actual
  FROM public.list_open_resource_broken_link_reports_v1(50) q
  WHERE q.resource_id = v_resource_id
    AND q.report_count = 2;
  IF v_actual <> 1 THEN
    RAISE EXCEPTION 'R1.11 verification failed: grouped broken-link queue mismatch';
  END IF;

  v_reviewed := public.review_resource_broken_link_reports(
    v_resource_id,
    v_reviewer,
    'resolved',
    'Source checked and metadata repaired.'
  );
  IF v_reviewed <> 2 THEN
    RAISE EXCEPTION 'R1.11 verification failed: expected two reviewed reports, got %', v_reviewed;
  END IF;

  SELECT count(*) INTO v_actual
  FROM public.resource_broken_link_reports br
  WHERE br.resource_id = v_resource_id
    AND br.status = 'resolved'
    AND br.resolved_by_user_id = v_reviewer
    AND br.resolved_at is not null;
  IF v_actual <> 2 THEN
    RAISE EXCEPTION 'R1.11 verification failed: resolution state mismatch';
  END IF;

  SELECT count(*) INTO v_actual
  FROM public.audit_logs a
  WHERE a.actor_user_id = v_reviewer
    AND a.action = 'knowledge.resource.broken_link.review'
    AND a.target_type = 'resource'
    AND a.target_id = v_resource_id::text;
  IF v_actual <> 1 THEN
    RAISE EXCEPTION 'R1.11 verification failed: broken-link review audit missing';
  END IF;

  v_summary := public.knowledge_analytics_summary_v1(30);
  IF (v_summary->>'openBrokenLinkReports')::integer <> 0 THEN
    RAISE EXCEPTION 'R1.11 verification failed: resolved reports remain open in summary';
  END IF;
END
$$;

SELECT 'R1.11 Knowledge analytics verification: PASS' AS result;
