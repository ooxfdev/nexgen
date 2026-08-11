\set ON_ERROR_STOP on

DO $$
DECLARE
  v_sig text;
BEGIN
  FOREACH v_sig IN ARRAY ARRAY[
    'public.manage_resource_metadata(uuid,uuid,public.resource_type,text,text,text,text,text,uuid,text,public.resource_rights_status,public.resource_visibility,public.resource_status,timestamp with time zone,uuid[])',
    'public.create_resource_category(uuid,text,text,text)',
    'public.update_resource_category(uuid,uuid,text,text,text)'
  ] LOOP
    IF to_regprocedure(v_sig) IS NULL THEN
      RAISE EXCEPTION 'missing management function: %', v_sig;
    END IF;
    IF has_function_privilege('anon', v_sig, 'EXECUTE') OR has_function_privilege('authenticated', v_sig, 'EXECUTE') THEN
      RAISE EXCEPTION 'browser role can execute management function: %', v_sig;
    END IF;
    IF NOT has_function_privilege('service_role', v_sig, 'EXECUTE') THEN
      RAISE EXCEPTION 'service_role cannot execute management function: %', v_sig;
    END IF;
  END LOOP;
END $$;

DO $$
DECLARE
  v_actor uuid := gen_random_uuid();
  v_category uuid;
  v_category_two uuid;
  v_tag_one uuid := gen_random_uuid();
  v_tag_two uuid := gen_random_uuid();
  v_resource uuid := gen_random_uuid();
  v_count integer;
  v_text text;
BEGIN
  INSERT INTO public.users(id, telegram_user_id, first_name)
  VALUES (v_actor, 'r1-exit-reviewer', 'Reviewer');

  v_category := public.create_resource_category(v_actor, 'market-structure', 'Market Structure', 'Initial description');
  SELECT count(*) INTO v_count FROM public.audit_logs
  WHERE actor_user_id = v_actor AND action = 'knowledge.category.created' AND target_id = v_category::text;
  IF v_count <> 1 THEN RAISE EXCEPTION 'category creation was not audited'; END IF;

  PERFORM public.update_resource_category(v_category, v_actor, 'market-structure', 'Market Structure Updated', 'Updated description');
  SELECT name INTO v_text FROM public.resource_categories WHERE id = v_category;
  IF v_text <> 'Market Structure Updated' THEN RAISE EXCEPTION 'category update failed'; END IF;
  SELECT count(*) INTO v_count FROM public.audit_logs
  WHERE actor_user_id = v_actor AND action = 'knowledge.category.updated' AND target_id = v_category::text
    AND before_data IS NOT NULL AND after_data IS NOT NULL;
  IF v_count <> 1 THEN RAISE EXCEPTION 'category update before/after audit missing'; END IF;

  v_category_two := public.create_resource_category(v_actor, 'risk', 'Risk', null);
  INSERT INTO public.resource_tags(id, slug, name) VALUES
    (v_tag_one, 'price-action', 'Price Action'),
    (v_tag_two, 'execution', 'Execution');

  INSERT INTO public.resources(
    id, type, title, description, source_url, original_creator, category_id, language,
    rights_status, status, visibility, last_verified_at, published_at, created_by_user_id
  ) VALUES (
    v_resource, 'article', 'Original title', 'Before', 'https://example.com/original', 'Original Author',
    v_category, 'en', 'external', 'published', 'members', now(), now(), v_actor
  );
  INSERT INTO public.resource_tag_links(resource_id, tag_id) VALUES (v_resource, v_tag_one);

  PERFORM public.manage_resource_metadata(
    v_resource, v_actor, 'guide', 'Managed title', 'After', 'https://example.com/managed',
    'Managed Author', 'https://example.com/cover.jpg', v_category_two, 'en', 'external',
    'public', 'published', now(), ARRAY[v_tag_two]
  );

  SELECT title INTO v_text FROM public.resources WHERE id = v_resource;
  IF v_text <> 'Managed title' THEN RAISE EXCEPTION 'resource metadata update failed'; END IF;
  SELECT count(*) INTO v_count FROM public.resource_tag_links WHERE resource_id = v_resource AND tag_id = v_tag_two;
  IF v_count <> 1 THEN RAISE EXCEPTION 'resource tags were not replaced'; END IF;
  SELECT count(*) INTO v_count FROM public.resource_tag_links WHERE resource_id = v_resource AND tag_id = v_tag_one;
  IF v_count <> 0 THEN RAISE EXCEPTION 'stale resource tag remained'; END IF;
  SELECT count(*) INTO v_count FROM public.audit_logs
  WHERE actor_user_id = v_actor AND action = 'knowledge.resource.metadata_updated' AND target_id = v_resource::text
    AND before_data->>'title' = 'Original title' AND after_data->>'title' = 'Managed title';
  IF v_count <> 1 THEN RAISE EXCEPTION 'resource before/after audit missing'; END IF;

  BEGIN
    PERFORM public.manage_resource_metadata(
      v_resource, gen_random_uuid(), 'guide', 'Spoofed', null, 'https://example.com/spoof', null, null,
      v_category_two, 'en', 'external', 'members', 'published', null, '{}'::uuid[]
    );
    RAISE EXCEPTION 'invalid actor was accepted';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'invalid actor was accepted' THEN RAISE; END IF;
    IF position('knowledge_management_actor_invalid' in SQLERRM) = 0 THEN RAISE; END IF;
  END;

  BEGIN
    PERFORM public.manage_resource_metadata(
      v_resource, v_actor, 'guide', 'Pending', null, 'https://example.com/pending', null, null,
      v_category_two, 'en', 'external', 'members', 'pending_review', null, '{}'::uuid[]
    );
    RAISE EXCEPTION 'pending_review management status was accepted';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'pending_review management status was accepted' THEN RAISE; END IF;
    IF position('knowledge_management_status_invalid' in SQLERRM) = 0 THEN RAISE; END IF;
  END;

  BEGIN
    PERFORM public.manage_resource_metadata(
      v_resource, v_actor, 'guide', 'Bad category', null, 'https://example.com/category', null, null,
      gen_random_uuid(), 'en', 'external', 'members', 'published', null, '{}'::uuid[]
    );
    RAISE EXCEPTION 'invalid category was accepted';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'invalid category was accepted' THEN RAISE; END IF;
    IF position('knowledge_management_category_invalid' in SQLERRM) = 0 THEN RAISE; END IF;
  END;

  BEGIN
    PERFORM public.create_resource_category(v_actor, 'Bad Slug', 'Bad', null);
    RAISE EXCEPTION 'invalid category slug was accepted';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'invalid category slug was accepted' THEN RAISE; END IF;
    IF position('knowledge_management_category_slug_invalid' in SQLERRM) = 0 THEN RAISE; END IF;
  END;
END $$;
