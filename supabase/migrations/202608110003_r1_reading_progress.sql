begin;

create table public.resource_reading_progress (
  user_id uuid not null references public.users(id) on delete cascade,
  resource_id uuid not null references public.resources(id) on delete cascade,
  current_page integer not null,
  total_pages integer not null,
  progress_percent numeric(5,2) generated always as (
    round((current_page::numeric / total_pages::numeric) * 100, 2)
  ) stored,
  last_read_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, resource_id),
  constraint resource_reading_progress_current_page_positive check (current_page > 0),
  constraint resource_reading_progress_total_pages_positive check (total_pages > 0),
  constraint resource_reading_progress_page_within_total check (current_page <= total_pages)
);

create index resource_reading_progress_continue_idx
  on public.resource_reading_progress (user_id, last_read_at desc);

create trigger resource_reading_progress_set_updated_at
before update on public.resource_reading_progress
for each row execute function public.set_updated_at();

alter table public.resource_reading_progress enable row level security;

-- Nexgen uses custom Telegram sessions rather than Supabase Auth. Reading
-- progress is private user data and stays behind the server application
-- boundary. Browser roles receive no direct read/write grants or policies.
revoke all on table public.resource_reading_progress from anon, authenticated;

commit;
