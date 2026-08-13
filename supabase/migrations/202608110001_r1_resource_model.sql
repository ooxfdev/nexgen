begin;

create type public.resource_type as enum (
  'book',
  'pdf',
  'article',
  'video',
  'website',
  'research',
  'guide',
  'tool',
  'template'
);

create type public.resource_rights_status as enum (
  'external',
  'owned',
  'licensed',
  'public_domain',
  'open_license',
  'permission_received'
);

create type public.resource_status as enum (
  'draft',
  'pending_review',
  'needs_changes',
  'published',
  'rejected',
  'archived'
);

create type public.resource_visibility as enum (
  'public',
  'members',
  'reviewers'
);

create table public.resource_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint resource_categories_slug_not_blank check (length(trim(slug)) > 0),
  constraint resource_categories_name_not_blank check (length(trim(name)) > 0)
);

create table public.resource_tags (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint resource_tags_slug_not_blank check (length(trim(slug)) > 0),
  constraint resource_tags_name_not_blank check (length(trim(name)) > 0)
);

create table public.resources (
  id uuid primary key default gen_random_uuid(),
  type public.resource_type not null,
  title text not null,
  description text,
  source_url text,
  original_creator text,
  cover_url text,
  category_id uuid references public.resource_categories(id) on delete set null,
  language text not null default 'en',
  rights_status public.resource_rights_status not null default 'external',
  status public.resource_status not null default 'draft',
  visibility public.resource_visibility not null default 'members',
  last_verified_at timestamptz,
  created_by_user_id uuid references public.users(id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint resources_title_not_blank check (length(trim(title)) > 0),
  constraint resources_language_not_blank check (length(trim(language)) > 0)
);

create table public.resource_tag_links (
  resource_id uuid not null references public.resources(id) on delete cascade,
  tag_id uuid not null references public.resource_tags(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (resource_id, tag_id)
);

create index resources_library_idx
  on public.resources (status, visibility, type, created_at desc)
  where deleted_at is null;
create index resources_category_idx
  on public.resources (category_id, created_at desc)
  where deleted_at is null;
create index resources_language_idx
  on public.resources (language, created_at desc)
  where deleted_at is null;
create index resource_tag_links_tag_idx
  on public.resource_tag_links (tag_id, resource_id);

create trigger resource_categories_set_updated_at
before update on public.resource_categories
for each row execute function public.set_updated_at();

create trigger resource_tags_set_updated_at
before update on public.resource_tags
for each row execute function public.set_updated_at();

create trigger resources_set_updated_at
before update on public.resources
for each row execute function public.set_updated_at();

alter table public.resource_categories enable row level security;
alter table public.resource_tags enable row level security;
alter table public.resources enable row level security;
alter table public.resource_tag_links enable row level security;

-- Nexgen uses a custom Telegram session rather than Supabase Auth. Knowledge
-- reads/writes therefore stay behind the server-side repository/application
-- boundary where knowledge.read / knowledge.submit / knowledge.review are
-- enforced. No direct browser grants are created for R1.1.
revoke all on table public.resource_categories from anon, authenticated;
revoke all on table public.resource_tags from anon, authenticated;
revoke all on table public.resources from anon, authenticated;
revoke all on table public.resource_tag_links from anon, authenticated;

commit;
