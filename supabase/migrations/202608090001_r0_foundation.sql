begin;

create extension if not exists pgcrypto;

create type public.membership_tier as enum ('free', 'active', 'vip');
create type public.community_access_state as enum ('active', 'locked', 'unknown');
create type public.platform_role as enum ('member', 'contributor', 'moderator', 'admin');

create table public.users (
  id uuid primary key default gen_random_uuid(),
  telegram_user_id text not null unique,
  telegram_username text,
  first_name text not null,
  last_name text,
  avatar_url text,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.profiles (
  user_id uuid primary key references public.users(id) on delete cascade,
  display_name text,
  bio text,
  country text,
  timezone text not null default 'UTC',
  preferred_language text not null default 'en',
  account_currency text not null default 'USD',
  date_format text not null default 'YYYY-MM-DD',
  number_format text not null default 'en-US',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.roles (
  id uuid primary key default gen_random_uuid(),
  key public.platform_role not null unique,
  name text not null,
  created_at timestamptz not null default now()
);

create table public.permissions (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  description text,
  created_at timestamptz not null default now()
);

create table public.role_permissions (
  role_id uuid not null references public.roles(id) on delete cascade,
  permission_id uuid not null references public.permissions(id) on delete cascade,
  primary key (role_id, permission_id)
);

create table public.user_roles (
  user_id uuid not null references public.users(id) on delete cascade,
  role_id uuid not null references public.roles(id) on delete cascade,
  granted_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (user_id, role_id)
);

create table public.memberships (
  user_id uuid primary key references public.users(id) on delete cascade,
  tier public.membership_tier not null default 'free',
  community_access public.community_access_state not null default 'unknown',
  last_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_settings (
  user_id uuid primary key references public.users(id) on delete cascade,
  notification_preferences jsonb not null default '{}'::jsonb,
  ui_preferences jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.feature_flags (
  key text primary key,
  enabled boolean not null default false,
  rollout_percent int not null default 0 check (rollout_percent between 0 and 100),
  admin_only boolean not null default false,
  allow_user_ids uuid[] not null default '{}',
  description text,
  updated_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  event_type text not null,
  title text not null,
  body text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references public.users(id) on delete set null,
  action text not null,
  target_type text,
  target_id text,
  before_data jsonb,
  after_data jsonb,
  correlation_id text,
  created_at timestamptz not null default now()
);

create table public.activity_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete set null,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index users_telegram_username_idx on public.users (lower(telegram_username));
create index notifications_user_created_idx on public.notifications (user_id, created_at desc);
create index audit_logs_created_idx on public.audit_logs (created_at desc);
create index activity_events_user_created_idx on public.activity_events (user_id, created_at desc);

insert into public.roles (key, name) values
  ('member', 'Member'),
  ('contributor', 'Contributor'),
  ('moderator', 'Moderator'),
  ('admin', 'Admin')
on conflict (key) do nothing;

insert into public.permissions (key, description) values
  ('community.post', 'Create community posts'),
  ('community.comment', 'Create community comments'),
  ('community.moderate', 'Moderate community content'),
  ('knowledge.read', 'Read knowledge resources'),
  ('knowledge.submit', 'Submit knowledge resources'),
  ('knowledge.review', 'Review knowledge submissions'),
  ('trading.plan.create', 'Create trade plans'),
  ('trading.journal.create', 'Create journal entries'),
  ('trading.journal.export', 'Export own trading journal'),
  ('prop.view', 'View prop intelligence'),
  ('prop.manage', 'Manage prop data'),
  ('broker.rebate.view', 'View rebate data'),
  ('admin.users', 'Manage users'),
  ('admin.system', 'Manage system settings')
on conflict (key) do nothing;

with grants(role_key, permission_key) as (
  values
    ('member','community.post'),
    ('member','community.comment'),
    ('member','knowledge.read'),
    ('member','knowledge.submit'),
    ('member','trading.plan.create'),
    ('member','trading.journal.create'),
    ('member','trading.journal.export'),
    ('member','prop.view'),
    ('member','broker.rebate.view'),

    ('contributor','community.post'),
    ('contributor','community.comment'),
    ('contributor','knowledge.read'),
    ('contributor','knowledge.submit'),
    ('contributor','trading.plan.create'),
    ('contributor','trading.journal.create'),
    ('contributor','trading.journal.export'),
    ('contributor','prop.view'),
    ('contributor','broker.rebate.view'),

    ('moderator','community.post'),
    ('moderator','community.comment'),
    ('moderator','community.moderate'),
    ('moderator','knowledge.read'),
    ('moderator','knowledge.submit'),
    ('moderator','knowledge.review'),
    ('moderator','trading.plan.create'),
    ('moderator','trading.journal.create'),
    ('moderator','trading.journal.export'),
    ('moderator','prop.view'),
    ('moderator','broker.rebate.view'),

    ('admin','community.post'),
    ('admin','community.comment'),
    ('admin','community.moderate'),
    ('admin','knowledge.read'),
    ('admin','knowledge.submit'),
    ('admin','knowledge.review'),
    ('admin','trading.plan.create'),
    ('admin','trading.journal.create'),
    ('admin','trading.journal.export'),
    ('admin','prop.view'),
    ('admin','prop.manage'),
    ('admin','broker.rebate.view'),
    ('admin','admin.users'),
    ('admin','admin.system')
)
insert into public.role_permissions(role_id, permission_id)
select r.id, p.id
from grants g
join public.roles r on r.key::text = g.role_key
join public.permissions p on p.key = g.permission_key
on conflict do nothing;

insert into public.feature_flags
  (key, enabled, rollout_percent, admin_only, description)
values
  ('community_feed', false, 0, false, 'Release 2 community feed'),
  ('journal_v2', false, 0, false, 'Future journal rollout'),
  ('prop_hub', false, 0, false, 'Release 5 prop hub'),
  ('broker_rebate', false, 0, false, 'Release 6 broker and rebate'),
  ('nexgen_ai', false, 0, false, 'Release 8 Nexgen AI'),
  ('new_analytics', false, 0, false, 'Future analytics rollout')
on conflict (key) do nothing;

-- RLS is enabled now, even though custom Telegram sessions are not Supabase Auth users.
-- The browser receives no direct write access to protected core identity tables.
alter table public.users enable row level security;
alter table public.profiles enable row level security;
alter table public.roles enable row level security;
alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;
alter table public.user_roles enable row level security;
alter table public.memberships enable row level security;
alter table public.user_settings enable row level security;
alter table public.feature_flags enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;
alter table public.activity_events enable row level security;

-- Public role/permission metadata can be read; assignment tables cannot.
create policy "roles_read" on public.roles
  for select using (true);

create policy "permissions_read" on public.permissions
  for select using (true);

create policy "role_permissions_read" on public.role_permissions
  for select using (true);

-- Feature flags can be read by the application layer; writes stay service/admin only.
create policy "feature_flags_read" on public.feature_flags
  for select using (true);

-- No browser policies for users/user_roles/memberships/audit_logs/activity_events.
-- Server-only repository operations use the service role and are validated by application permissions.

commit;
