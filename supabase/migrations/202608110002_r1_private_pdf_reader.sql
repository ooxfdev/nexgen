begin;

alter table public.resources
  add column private_pdf_available boolean not null default false,
  add column pdf_page_count integer;

alter table public.resources
  add constraint resources_private_pdf_consistency
  check (
    (
      private_pdf_available = false
      and pdf_page_count is null
    )
    or (
      private_pdf_available = true
      and type = 'pdf'
      and rights_status <> 'external'
      and pdf_page_count is not null
      and pdf_page_count > 0
    )
  );

-- Nexgen uses custom Telegram sessions instead of Supabase Auth in the browser.
-- The bucket therefore remains private and browser roles receive no direct
-- storage policy. Authorized server routes issue short-lived signed URLs.
insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'knowledge-private',
  'knowledge-private',
  false,
  52428800,
  array['application/pdf']::text[]
)
on conflict (id) do update
set
  name = excluded.name,
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

commit;
