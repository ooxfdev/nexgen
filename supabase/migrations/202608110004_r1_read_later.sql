begin;

create table public.resource_read_later (
  user_id uuid not null references public.users(id) on delete cascade,
  resource_id uuid not null references public.resources(id) on delete cascade,
  status text not null default 'unread',
  saved_at timestamptz not null default now(),
  status_changed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, resource_id),
  constraint resource_read_later_status_valid check (
    status in ('unread', 'reading', 'completed', 'archived')
  )
);

create index resource_read_later_queue_idx
  on public.resource_read_later (user_id, status, status_changed_at desc);

create trigger resource_read_later_set_updated_at
before update on public.resource_read_later
for each row execute function public.set_updated_at();

alter table public.resource_read_later enable row level security;

-- Nexgen uses custom Telegram sessions rather than Supabase Auth. Read Later
-- state is private user data and stays behind the server application boundary.
-- Browser roles receive no direct table grants or RLS policies.
revoke all on table public.resource_read_later from anon, authenticated;

commit;
