\set ON_ERROR_STOP on

DO $$
DECLARE
  actor_id uuid := gen_random_uuid();
  original_owner uuid := gen_random_uuid();
  active_category uuid := gen_random_uuid();
  archived_category uuid := gen_random_uuid();
  tag_id uuid := gen_random_uuid();
  resource_id uuid := gen_random_uuid();
  pdf_id uuid := gen_random_uuid();
  created_category uuid;
  old_published_at timestamptz;
  old_verified_at timestamptz;
  actual integer;
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'resource_categories'
      AND column_name = 'archived_at'
  ) THEN
    RAISE EXCEPTION 'R1 MVP admin verification failed: resource_categories.archived_at missing';
  END IF;

  IF to_regprocedure('public.update_published_resource_metadata(uuid,uuid,public.resource_type,text,text,text,text,text,uuid,text,public.resource_rights_status,public.resource_visibility,uuid[],boolean)') IS NULL THEN
    RAISE EXCEPTION 'R1 MVP admin verification failed: resource metadata RPC missing';
  END IF;
  IF to_regprocedure('public.save_resource_category(uuid,uuid,text,text,text)') IS NULL
     OR to_regprocedure('public.set_resource_category_archived(uuid,uuid,boolean)') IS NULL THEN
    RAISE EXCEPTION 'R1 MVP admin verification failed: category RPC missing';
  END IF;

  IF has_function_privilege('anon', 'public.update_published_resource_metadata(uuid,uuid,public.resource_type,text,text,text,text,text,uuid,text,public.resource_rights_status,public.resource_visibility,uuid[],boolean)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.update_published_resource_metadata(uuid,uuid,public.resource_type,text,text,text,text,text,uuid,text,public.resource_rights_status,public.resource_visibility,uuid[],boolean)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.save_resource_category(uuid,uuid,text,text,text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.save_resource_category(uuid,uuid,text,text,text)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.set_resource_category_archived(uuid,uuid,boolean)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.set_resource_category_archived(uuid,uuid,boolean)', 'EXECUTE') THEN
    RAISE EXCEPTION 'R1 MVP admin verification failed: browser execute grant detected';
  END IF;

  IF NOT has_function_privilege('service_role', 'public.update_published_resource_metadata(uuid,uuid,public.resource_type,text,text,text,text,text,uuid,text,public.resource_rights_status,public.resource_visibility,uuid[],boolean)', 'EXECUTE')
     OR NOT has_function_privilege('service_role', 'public.save_resource_category(uuid,uuid,text,text,text)', 'EXECUTE')
     OR NOT has_function_privilege('service_role', 'public.set_resource_category_archived(uuid,uuid,boolean)', 'EXECUTE') THEN
    RAISE EXCEPTION 'R1 MVP admin verification failed: service_role execute grant missing';
  END IF;

  INSERT INTO public.users(id, telegram_user_id, first_name)
  VALUES
    (actor_id, 'r1_mvp_admin_actor', 'Admin'),
    (original_owner, 'r1_mvp_owner', 'Owner');

  INSERT INTO public.resource_categories(id, slug, name)
  VALUES
    (active_category, 'mvp-active', 'MVP Active'),
    (archived_category, 'mvp-archived', 'MVP Archived');
  INSERT INTO public.resource_tags(id, slug, name)
  VALUES (tag_id, 'mvp-tag', 'MVP Tag');

  PERFORM public.set_resource_category_archived(actor_id, archived_category, true);

  INSERT INTO public.resources(
    id, type, title, description, source_url, original_creator, category_id,
    language, rights_status, status, visibility, last_verified_at,
    created_by_user_id, published_at
  ) VALUES (
    resource_id, 'article', 'Before metadata update', 'Before',
    'https://example.com/before', 'Original', active_category,
    'en', 'external', 'published', 'members', now() - interval '1 day',
    original_owner, now() - interval '2 days'
  );

  SELECT published_at, last_verified_at
  INTO old_published_at, old_verified_at
  FROM public.resources WHERE id = resource_id;

  PERFORM public.update_published_resource_metadata(
    resource_id,
    actor_id,
    'guide',
    'After metadata update',
    'Updated description',
    'https://example.com/after',
    'Updated Creator',
    'https://example.com/cover.png',
    active_category,
    'en',
    'open_license',
    'public',
    ARRAY[tag_id],
    true
  );

  SELECT count(*) INTO actual
  FROM public.resources
  WHERE id = resource_id
    AND type = 'guide'
    AND title = 'After metadata update'
    AND description = 'Updated description'
    AND source_url = 'https://example.com/after'
    AND original_creator = 'Updated Creator'
    AND cover_url = 'https://example.com/cover.png'
    AND category_id = active_category
    AND rights_status = 'open_license'
    AND visibility = 'public'
    AND status = 'published'
    AND created_by_user_id = original_owner
    AND published_at = old_published_at
    AND last_verified_at > old_verified_at;
  IF actual <> 1 THEN
    RAISE EXCEPTION 'R1 MVP admin verification failed: published metadata or immutable publication fields mismatch';
  END IF;

  SELECT count(*) INTO actual
  FROM public.resource_tag_links
  WHERE resource_id = resource_id AND tag_id = tag_id;
  IF actual <> 1 THEN
    RAISE EXCEPTION 'R1 MVP admin verification failed: tag replacement mismatch';
  END IF;

  BEGIN
    PERFORM public.update_published_resource_metadata(
      resource_id, actor_id, 'guide', 'No verification', null,
      'https://example.com/no-verification', null, null, active_category, 'en',
      'external', 'members', '{}'::uuid[], false
    );
    RAISE EXCEPTION 'R1 MVP admin verification failed: unverified metadata update unexpectedly succeeded';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'R1 MVP admin verification failed:%' THEN RAISE; END IF;
    IF SQLERRM NOT LIKE '%resource_management_rights_verification_required%' THEN
      RAISE EXCEPTION 'R1 MVP admin verification failed: unexpected verification error: %', SQLERRM;
    END IF;
  END;

  BEGIN
    PERFORM public.update_published_resource_metadata(
      resource_id, actor_id, 'guide', 'Archived reassignment', null,
      'https://example.com/archived', null, null, archived_category, 'en',
      'external', 'members', '{}'::uuid[], true
    );
    RAISE EXCEPTION 'R1 MVP admin verification failed: archived category reassignment unexpectedly succeeded';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'R1 MVP admin verification failed:%' THEN RAISE; END IF;
    IF SQLERRM NOT LIKE '%resource_management_category_invalid%' THEN
      RAISE EXCEPTION 'R1 MVP admin verification failed: unexpected archived category error: %', SQLERRM;
    END IF;
  END;

  created_category := public.save_resource_category(
    actor_id, null, 'mvp-created', 'MVP Created', 'Created by proof'
  );
  PERFORM public.save_resource_category(
    actor_id, created_category, 'mvp-created-updated', 'MVP Created Updated', 'Updated by proof'
  );

  PERFORM public.update_published_resource_metadata(
    resource_id, actor_id, 'guide', 'Category retained', null,
    'https://example.com/retained', null, null, created_category, 'en',
    'external', 'members', '{}'::uuid[], true
  );
  PERFORM public.set_resource_category_archived(actor_id, created_category, true);

  -- Retaining the already assigned archived category is allowed while assigning
  -- an archived category to a different Resource remains blocked.
  PERFORM public.update_published_resource_metadata(
    resource_id, actor_id, 'guide', 'Archived category retained', null,
    'https://example.com/retained-again', null, null, created_category, 'en',
    'external', 'members', '{}'::uuid[], true
  );

  BEGIN
    INSERT INTO public.resources(
      type, title, source_url, category_id, rights_status, status, visibility,
      last_verified_at, published_at
    ) VALUES (
      'article', 'Direct archived category', 'https://example.com/direct',
      archived_category, 'external', 'published', 'members', now(), now()
    );
    RAISE EXCEPTION 'R1 MVP admin verification failed: direct archived category assignment unexpectedly succeeded';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'R1 MVP admin verification failed:%' THEN RAISE; END IF;
    IF SQLERRM NOT LIKE '%resource_category_not_active%' THEN
      RAISE EXCEPTION 'R1 MVP admin verification failed: unexpected category trigger error: %', SQLERRM;
    END IF;
  END;

  INSERT INTO public.resources(
    id, type, title, rights_status, status, visibility, last_verified_at,
    created_by_user_id, published_at, private_pdf_available, pdf_page_count
  ) VALUES (
    pdf_id, 'pdf', 'Private PDF invariant', 'owned', 'published', 'members', now(),
    original_owner, now(), true, 1
  );

  BEGIN
    PERFORM public.update_published_resource_metadata(
      pdf_id, actor_id, 'article', 'Invalid PDF type change', null,
      null, null, null, null, 'en', 'owned', 'members', '{}'::uuid[], true
    );
    RAISE EXCEPTION 'R1 MVP admin verification failed: private PDF type conflict unexpectedly succeeded';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'R1 MVP admin verification failed:%' THEN RAISE; END IF;
    IF SQLERRM NOT LIKE '%resource_management_private_pdf_conflict%' THEN
      RAISE EXCEPTION 'R1 MVP admin verification failed: unexpected private PDF type error: %', SQLERRM;
    END IF;
  END;

  BEGIN
    PERFORM public.update_published_resource_metadata(
      pdf_id, actor_id, 'pdf', 'Invalid PDF rights change', null,
      'https://example.com/external', null, null, null, 'en', 'external', 'members', '{}'::uuid[], true
    );
    RAISE EXCEPTION 'R1 MVP admin verification failed: private PDF external-rights conflict unexpectedly succeeded';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'R1 MVP admin verification failed:%' THEN RAISE; END IF;
    IF SQLERRM NOT LIKE '%resource_management_private_pdf_conflict%' THEN
      RAISE EXCEPTION 'R1 MVP admin verification failed: unexpected private PDF rights error: %', SQLERRM;
    END IF;
  END;

  PERFORM public.set_resource_category_archived(actor_id, created_category, false);

  SELECT count(*) INTO actual
  FROM public.audit_logs
  WHERE actor_user_id = actor_id
    AND action = 'knowledge.resource.metadata_updated'
    AND target_id = resource_id::text;
  IF actual < 3 THEN
    RAISE EXCEPTION 'R1 MVP admin verification failed: resource update audit trail missing';
  END IF;

  SELECT count(*) INTO actual
  FROM public.audit_logs
  WHERE actor_user_id = actor_id
    AND target_type = 'resource_category'
    AND action IN (
      'knowledge.category.created',
      'knowledge.category.updated',
      'knowledge.category.archived',
      'knowledge.category.unarchived'
    );
  IF actual < 4 THEN
    RAISE EXCEPTION 'R1 MVP admin verification failed: category audit trail missing';
  END IF;
END
$$;

SELECT 'R1 MVP catalog administration verification: PASS' AS result;
