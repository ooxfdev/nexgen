\set ON_ERROR_STOP on

begin;

insert into public.users(id, telegram_user_id, telegram_username, first_name)
values
  ('11111111-1111-4111-8111-111111111111', 'r1_mvp_member', 'r1_mvp_member', 'MVP Member'),
  ('22222222-2222-4222-8222-222222222222', 'r1_mvp_admin', 'r1_mvp_admin', 'MVP Admin'),
  ('66666666-6666-4666-8666-666666666666', 'r1_mvp_moderator', 'r1_mvp_moderator', 'MVP Moderator');

insert into public.profiles(user_id, display_name, preferred_language, timezone)
values
  ('11111111-1111-4111-8111-111111111111', 'MVP Member', 'en', 'UTC'),
  ('22222222-2222-4222-8222-222222222222', 'MVP Admin', 'en', 'UTC'),
  ('66666666-6666-4666-8666-666666666666', 'MVP Moderator', 'en', 'UTC');

insert into public.memberships(user_id, tier, community_access, last_verified_at)
values
  ('11111111-1111-4111-8111-111111111111', 'active', 'active', now()),
  ('22222222-2222-4222-8222-222222222222', 'active', 'active', now()),
  ('66666666-6666-4666-8666-666666666666', 'active', 'active', now());

insert into public.user_roles(user_id, role_id)
select assignments.user_id, r.id
from (
  values
    ('11111111-1111-4111-8111-111111111111'::uuid, 'member'::public.platform_role),
    ('22222222-2222-4222-8222-222222222222'::uuid, 'admin'::public.platform_role),
    ('66666666-6666-4666-8666-666666666666'::uuid, 'moderator'::public.platform_role)
) assignments(user_id, role_key)
join public.roles r on r.key = assignments.role_key;

insert into public.resource_categories(id, slug, name, description)
values (
  '44444444-4444-4444-8444-444444444444',
  'mvp-foundations',
  'MVP Foundations',
  'Stable taxonomy used by the isolated R1 MVP proof.'
);

insert into public.resource_tags(id, slug, name)
values (
  '55555555-5555-4555-8555-555555555555',
  'mvp-proof',
  'MVP Proof'
);

insert into public.resources(
  id,
  type,
  title,
  description,
  category_id,
  language,
  rights_status,
  status,
  visibility,
  last_verified_at,
  created_by_user_id,
  published_at,
  private_pdf_available,
  pdf_page_count
)
values (
  '33333333-3333-4333-8333-333333333333',
  'pdf',
  'Nexgen MVP Private PDF',
  'Published owned PDF used only by the fresh local R1 MVP proof.',
  '44444444-4444-4444-8444-444444444444',
  'en',
  'owned',
  'published',
  'members',
  now(),
  '22222222-2222-4222-8222-222222222222',
  now(),
  true,
  3
);

insert into public.resource_tag_links(resource_id, tag_id)
values (
  '33333333-3333-4333-8333-333333333333',
  '55555555-5555-4555-8555-555555555555'
);

commit;

select 'R1 MVP runtime seed: PASS' as result;
