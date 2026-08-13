begin;

create table public.resource_collections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  description text,
  visibility text not null default 'private',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint resource_collections_title_check
    check (char_length(btrim(title)) between 1 and 120),
  constraint resource_collections_description_check
    check (description is null or char_length(description) <= 1000),
  constraint resource_collections_visibility_check
    check (visibility in ('private', 'unlisted', 'public'))
);

create index resource_collections_user_updated_idx
  on public.resource_collections (user_id, updated_at desc);

create index resource_collections_visibility_updated_idx
  on public.resource_collections (visibility, updated_at desc);

create trigger resource_collections_set_updated_at
before update on public.resource_collections
for each row execute function public.set_updated_at();

create table public.resource_collection_items (
  collection_id uuid not null references public.resource_collections(id) on delete cascade,
  resource_id uuid not null references public.resources(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (collection_id, resource_id)
);

create index resource_collection_items_resource_idx
  on public.resource_collection_items (resource_id, added_at desc);

create or replace function public.touch_resource_collection_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  target_collection_id uuid;
begin
  if tg_op = 'DELETE' then
    target_collection_id := old.collection_id;
  else
    target_collection_id := new.collection_id;
  end if;

  update public.resource_collections
  set updated_at = now()
  where id = target_collection_id;

  return null;
end;
$$;

create trigger resource_collection_items_touch_collection
  after insert or delete on public.resource_collection_items
  for each row execute function public.touch_resource_collection_updated_at();

alter table public.resource_collections enable row level security;
alter table public.resource_collection_items enable row level security;

-- Nexgen uses custom Telegram sessions. Collection ownership and visibility are
-- enforced by the server application layer; browser roles receive no direct
-- access even for public/unlisted collection metadata.
revoke all on table public.resource_collections from anon, authenticated;
revoke all on table public.resource_collection_items from anon, authenticated;

commit;
