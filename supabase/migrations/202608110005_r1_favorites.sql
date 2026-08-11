begin;

create table public.resource_favorites (
  user_id uuid not null references public.users(id) on delete cascade,
  resource_id uuid not null references public.resources(id) on delete cascade,
  favorited_at timestamptz not null default now(),
  primary key (user_id, resource_id)
);

create index resource_favorites_user_idx
  on public.resource_favorites (user_id, favorited_at desc);

alter table public.resource_favorites enable row level security;

-- Nexgen uses custom Telegram sessions rather than Supabase Auth. Favorites
-- are private user state and stay behind the server application boundary.
-- Browser roles receive no direct table grants or RLS policies.
revoke all on table public.resource_favorites from anon, authenticated;

commit;
