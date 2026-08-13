\set ON_ERROR_STOP on

DO $$
DECLARE
  category_id uuid := gen_random_uuid();
  hidden_category_id uuid := gen_random_uuid();
  tag_id uuid := gen_random_uuid();
  hidden_tag_id uuid := gen_random_uuid();
  article_id uuid := gen_random_uuid();
  tool_id uuid := gen_random_uuid();
  unrelated_id uuid := gen_random_uuid();
  pending_id uuid := gen_random_uuid();
  reviewer_only_id uuid := gen_random_uuid();
  deleted_id uuid := gen_random_uuid();
  research_id uuid := gen_random_uuid();
  response jsonb;
  second_page jsonb;
  facets jsonb;
  first_id text;
  second_id text;
  actual integer;
  leaked boolean;
BEGIN
  IF to_regprocedure('public.search_published_resources_v1(text,public.resource_type,text,text,integer,integer)') is null THEN
    RAISE EXCEPTION 'R1.9 verification failed: search function missing';
  END IF;
  IF to_regprocedure('public.list_universal_search_facets_v1()') is null THEN
    RAISE EXCEPTION 'R1.9 verification failed: facet function missing';
  END IF;

  IF has_function_privilege('anon', 'public.search_published_resources_v1(text,public.resource_type,text,text,integer,integer)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.search_published_resources_v1(text,public.resource_type,text,text,integer,integer)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.list_universal_search_facets_v1()', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.list_universal_search_facets_v1()', 'EXECUTE') THEN
    RAISE EXCEPTION 'R1.9 verification failed: browser function execute grant detected';
  END IF;

  IF NOT has_function_privilege('service_role', 'public.search_published_resources_v1(text,public.resource_type,text,text,integer,integer)', 'EXECUTE')
    OR NOT has_function_privilege('service_role', 'public.list_universal_search_facets_v1()', 'EXECUTE') THEN
    RAISE EXCEPTION 'R1.9 verification failed: service_role execute grant missing';
  END IF;

  INSERT INTO public.resource_categories(id, slug, name)
  VALUES
    (category_id, 'risk-management', 'Risk Management'),
    (hidden_category_id, 'reviewer-secret', 'Reviewer Secret');

  INSERT INTO public.resource_tags(id, slug, name)
  VALUES
    (tag_id, 'risk', 'Risk'),
    (hidden_tag_id, 'pending-secret', 'Pending Secret');

  INSERT INTO public.resources(
    id, type, title, description, source_url, original_creator, category_id,
    rights_status, status, visibility, last_verified_at, published_at
  )
  VALUES
    (article_id, 'article', 'Risk Framework', 'Position sizing and risk controls', 'https://example.com/risk-framework', 'Nexgen Research', category_id, 'external', 'published', 'members', now(), now()),
    (tool_id, 'tool', 'Risk Calculator', 'A practical risk utility', 'https://example.com/risk-calculator', 'Nexgen Tools', category_id, 'external', 'published', 'public', now(), now() - interval '1 minute'),
    (unrelated_id, 'website', 'Market Calendar', 'Economic events', 'https://example.com/calendar', 'Example', null, 'external', 'published', 'members', now(), now() - interval '2 minutes'),
    (pending_id, 'article', 'Risk Pending Secret', 'Must never be searchable', 'https://example.com/pending', 'Private Reviewer', hidden_category_id, 'external', 'pending_review', 'reviewers', null, null),
    (reviewer_only_id, 'article', 'Risk Reviewer Only', 'Must never be searchable', 'https://example.com/reviewer-only', 'Private Reviewer', hidden_category_id, 'external', 'published', 'reviewers', now(), now()),
    (deleted_id, 'article', 'Risk Deleted', 'Must never be searchable', 'https://example.com/deleted', 'Deleted', category_id, 'external', 'published', 'members', now(), now()),
    (research_id, 'research', 'Risk Research', 'Published but outside R1.9 type scope', 'https://example.com/research', 'Research', category_id, 'external', 'published', 'members', now(), now());

  UPDATE public.resources SET deleted_at = now() WHERE id = deleted_id;

  INSERT INTO public.resource_tag_links(resource_id, tag_id)
  VALUES
    (article_id, tag_id),
    (tool_id, tag_id),
    (pending_id, hidden_tag_id),
    (reviewer_only_id, hidden_tag_id);

  response := public.search_published_resources_v1('risk', null, null, null, 1, 1);
  IF (response->>'total')::integer <> 2 THEN
    RAISE EXCEPTION 'R1.9 verification failed: permission-safe risk total mismatch: %', response->>'total';
  END IF;
  IF jsonb_array_length(response->'items') <> 1 THEN
    RAISE EXCEPTION 'R1.9 verification failed: page size was not enforced';
  END IF;
  first_id := response->'items'->0->>'id';

  second_page := public.search_published_resources_v1('risk', null, null, null, 2, 1);
  IF (second_page->>'total')::integer <> 2 OR jsonb_array_length(second_page->'items') <> 1 THEN
    RAISE EXCEPTION 'R1.9 verification failed: second page contract mismatch';
  END IF;
  second_id := second_page->'items'->0->>'id';
  IF first_id = second_id THEN
    RAISE EXCEPTION 'R1.9 verification failed: pagination returned duplicate resource';
  END IF;

  response := public.search_published_resources_v1('risk', 'tool', null, null, 1, 18);
  IF (response->>'total')::integer <> 1 OR response->'items'->0->>'id' <> tool_id::text THEN
    RAISE EXCEPTION 'R1.9 verification failed: type filter mismatch';
  END IF;

  response := public.search_published_resources_v1(null, null, 'risk-management', null, 1, 18);
  IF (response->>'total')::integer <> 2 THEN
    RAISE EXCEPTION 'R1.9 verification failed: category filter leaked or omitted resources';
  END IF;

  response := public.search_published_resources_v1(null, null, null, 'risk', 1, 18);
  IF (response->>'total')::integer <> 2 THEN
    RAISE EXCEPTION 'R1.9 verification failed: tag filter leaked or omitted resources';
  END IF;

  response := public.search_published_resources_v1('risk', 'research', null, null, 1, 18);
  IF (response->>'total')::integer <> 0 THEN
    RAISE EXCEPTION 'R1.9 verification failed: non-R1.9 Resource type became searchable';
  END IF;

  response := public.search_published_resources_v1('risk', null, null, null, 1, 18);
  SELECT exists (
    select 1
    from jsonb_array_elements(response->'items') item
    where item ?| array[
      'createdByUserId',
      'created_by_user_id',
      'status',
      'visibility',
      'rightsStatus',
      'reviewNote',
      'reviewedByUserId',
      'submittedAt',
      'privatePdfPageCount'
    ]
  ) INTO leaked;
  IF leaked THEN
    RAISE EXCEPTION 'R1.9 verification failed: private/internal Resource metadata leaked into search result';
  END IF;

  SELECT count(*) INTO actual
  FROM jsonb_array_elements(response->'items') item
  WHERE item->>'id' IN (
    pending_id::text,
    reviewer_only_id::text,
    deleted_id::text,
    research_id::text
  );
  IF actual <> 0 THEN
    RAISE EXCEPTION 'R1.9 verification failed: private/deleted/out-of-scope Resource leaked into results';
  END IF;

  facets := public.list_universal_search_facets_v1();
  SELECT count(*) INTO actual
  FROM jsonb_array_elements(facets->'categories') category
  WHERE category->>'slug' = 'reviewer-secret';
  IF actual <> 0 THEN
    RAISE EXCEPTION 'R1.9 verification failed: reviewer-only category leaked into facets';
  END IF;

  SELECT count(*) INTO actual
  FROM jsonb_array_elements(facets->'tags') tag
  WHERE tag->>'slug' = 'pending-secret';
  IF actual <> 0 THEN
    RAISE EXCEPTION 'R1.9 verification failed: pending-only tag leaked into facets';
  END IF;
END
$$;

SELECT 'R1.9 Universal Search verification: PASS' AS result;
