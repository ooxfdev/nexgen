\set ON_ERROR_STOP on

DO $$
DECLARE
  member_one uuid := gen_random_uuid();
  member_two uuid := gen_random_uuid();
  reviewer uuid := gen_random_uuid();
  category_id uuid := gen_random_uuid();
  resource_id uuid := gen_random_uuid();
  owned_resource_id uuid := gen_random_uuid();
  report_one jsonb;
  report_duplicate jsonb;
  report_two jsonb;
  summary jsonb;
  reviewed integer;
  actual integer;
BEGIN
  IF to_regclass('public.resource_broken_link_reports') is null THEN
    RAISE EXCEPTION 'R1.11 verification failed: broken-link report table missing';
  END IF;

  SELECT count(*) INTO actual
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname = 'resource_broken_link_reports'
    AND c.relrowsecurity;
  IF actual <> 1 THEN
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

  SELECT count(*) INTO actual
  FROM information_schema.role_table_grants
  WHERE table_schema = 'public'
    AND table_name IN ('resource_broken_link_reports', 'activity_events')
    AND grantee IN ('anon', 'authenticated');
  IF actual <> 0 THEN
    RAISE EXCEPTION 'R1.11 verification failed: browser table grant detected: %', actual;
  END IF;

  INSERT INTO public.users(id, telegram_user_id, first_name)
  VALUES
    (member_one, 'r111_member_one', 'Member One'),
    (member_two, 'r111_member_two', 'Member Two'),
    (reviewer, 'r111_reviewer', 'Reviewer');

  INSERT INTO public.resource_categories(id, slug, name)
  VALUES (category_id, 'risk-management-r111', 'Risk Management R1.11');

  INSERT INTO public.resources(
    id, type, title, source_url, original_creator, category_id, language,
    rights_status, status, visibility, last_verified_at, published_at
  ) VALUES
    (
      resource_id,
      'website',
      'R1.11 External Resource',
      'https://example.com/r111',
      'Example Creator',
      category_id,
      'en',
      'external',
      'published',
      'members',
      now(),
      now()
    ),
    (
      owned_resource_id,
      'guide',
      'R1.11 Owned Resource',
      null,
      'Nexgen',
      category_id,
      'en',
      'owned',
      'published',
      'members',
      now(),
      now()
    );

  report_one := public.create_resource_broken_link_report(member_one, resource_id);
  IF coalesce((report_one->>'created')::boolean, false) is not true THEN
    RAISE EXCEPTION 'R1.11 verification failed: first report was not created';
  END IF;

  report_duplicate := public.create_resource_broken_link_report(member_one, resource_id);
  IF coalesce((report_duplicate->>'created')::boolean, true) is not false THEN
    RAISE EXCEPTION 'R1.11 verification failed: duplicate open report was created';
  END IF;

  report_two := public.create_resource_broken_link_report(member_two, resource_id);
  IF coalesce((report_two->>'created')::boolean, false) is not true THEN
    RAISE EXCEPTION 'R1.11 verification failed: second member report was not created';
  END IF;

  SELECT count(*) INTO actual
  FROM public.resource_broken_link_reports
  WHERE resource_id = resource_id
    AND status = 'open';
  IF actual <> 2 THEN
    RAISE EXCEPTION 'R1.11 verification failed: expected two open reports, got %', actual;
  END IF;

  SELECT count(*) INTO actual
  FROM public.activity_events
  WHERE event_type = 'knowledge.resource.broken_link_reported'
    AND payload->>'resourceId' = resource_id::text;
  IF actual <> 2 THEN
    RAISE EXCEPTION 'R1.11 verification failed: duplicate report polluted activity events';
  END IF;

  BEGIN
    PERFORM public.create_resource_broken_link_report(member_one, owned_resource_id);
    RAISE EXCEPTION 'R1.11 verification failed: owned/no-source resource accepted a broken-link report';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'R1.11 verification failed:%' THEN RAISE; END IF;
  END;

  INSERT INTO public.activity_events(user_id, event_type, payload)
  VALUES
    (
      member_one,
      'knowledge.search.performed',
      jsonb_build_object(
        'queryPresent', true,
        'page', 1,
        'type', 'website',
        'category', null,
        'tag', null
      )
    ),
    (member_one, 'knowledge.resource.opened', jsonb_build_object('resourceId', resource_id)),
    (member_one, 'knowledge.resource.saved', jsonb_build_object('resourceId', resource_id, 'saveKind', 'favorite')),
    (member_one, 'knowledge.resource.completed', jsonb_build_object('resourceId', resource_id));

  INSERT INTO public.activity_events(user_id, event_type, payload)
  VALUES (member_one, 'knowledge.resource.completed', jsonb_build_object('resourceId', resource_id))
  ON CONFLICT DO NOTHING;

  SELECT count(*) INTO actual
  FROM public.activity_events
  WHERE user_id = member_one
    AND event_type = 'knowledge.resource.completed'
    AND payload->>'resourceId' = resource_id::text;
  IF actual <> 1 THEN
    RAISE EXCEPTION 'R1.11 verification failed: completion dedupe invariant mismatch';
  END IF;

  SELECT count(*) INTO actual
  FROM public.activity_events
  WHERE event_type = 'knowledge.search.performed'
    AND payload ? 'query';
  IF actual <> 0 THEN
    RAISE EXCEPTION 'R1.11 verification failed: raw search query key detected';
  END IF;

  summary := public.knowledge_analytics_summary_v1(30);
  IF (summary->>'searches')::integer <> 1
    OR (summary->>'resourceOpens')::integer <> 1
    OR (summary->>'saves')::integer <> 1
    OR (summary->>'completions')::integer <> 1
    OR (summary->>'brokenLinkReports')::integer <> 2
    OR (summary->>'openBrokenLinkReports')::integer <> 2 THEN
    RAISE EXCEPTION 'R1.11 verification failed: analytics summary counts mismatch: %', summary;
  END IF;

  IF summary->'popularCategories'->0->>'slug' <> 'risk-management-r111' THEN
    RAISE EXCEPTION 'R1.11 verification failed: popular category aggregation mismatch: %', summary->'popularCategories';
  END IF;

  SELECT count(*) INTO actual
  FROM public.list_open_resource_broken_link_reports_v1(50) q
  WHERE q.resource_id = resource_id
    AND q.report_count = 2;
  IF actual <> 1 THEN
    RAISE EXCEPTION 'R1.11 verification failed: grouped broken-link queue mismatch';
  END IF;

  reviewed := public.review_resource_broken_link_reports(
    resource_id,
    reviewer,
    'resolved',
    'Source checked and metadata repaired.'
  );
  IF reviewed <> 2 THEN
    RAISE EXCEPTION 'R1.11 verification failed: expected two reviewed reports, got %', reviewed;
  END IF;

  SELECT count(*) INTO actual
  FROM public.resource_broken_link_reports br
  WHERE br.resource_id = resource_id
    AND br.status = 'resolved'
    AND br.resolved_by_user_id = reviewer
    AND br.resolved_at is not null;
  IF actual <> 2 THEN
    RAISE EXCEPTION 'R1.11 verification failed: resolution state mismatch';
  END IF;

  SELECT count(*) INTO actual
  FROM public.audit_logs a
  WHERE a.actor_user_id = reviewer
    AND a.action = 'knowledge.resource.broken_link.review'
    AND a.target_type = 'resource'
    AND a.target_id = resource_id::text;
  IF actual <> 1 THEN
    RAISE EXCEPTION 'R1.11 verification failed: broken-link review audit missing';
  END IF;

  summary := public.knowledge_analytics_summary_v1(30);
  IF (summary->>'openBrokenLinkReports')::integer <> 0 THEN
    RAISE EXCEPTION 'R1.11 verification failed: resolved reports remain open in summary';
  END IF;
END
$$;

SELECT 'R1.11 Knowledge analytics verification: PASS' AS result;
