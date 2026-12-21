-- 0011_exports.sql
-- Tabel document_exports + bucket private Storage (`exports`, `school-assets`) + RLS.

create table public.document_exports (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  module_id uuid not null references public.modules(id) on delete cascade,
  format text not null check (format in ('docx', 'pdf')),
  storage_path text not null default '',
  status text not null default 'processing' check (
    status in ('processing', 'completed', 'failed')
  ),
  error_message text,
  created_at timestamptz not null default now()
);

create index document_exports_module_created_idx
  on public.document_exports (module_id, created_at desc);

create index document_exports_project_created_idx
  on public.document_exports (project_id, created_at desc);

alter table public.document_exports enable row level security;

create policy "document_exports_owner_all"
  on public.document_exports
  for all
  to authenticated
  using (public.owns_project(project_id) and public.owns_module(module_id))
  with check (public.owns_project(project_id) and public.owns_module(module_id));

-- Private Storage bucket untuk file ekspor dokumen (DOCX/PDF)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'exports',
  'exports',
  false,
  20971520,
  array[
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/pdf'
  ]
)
on conflict (id) do update
set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Private Storage bucket untuk aset sekolah (logo PNG/JPEG/WebP)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'school-assets',
  'school-assets',
  false,
  2097152,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Policy RLS Storage: hanya pemilik folder {user_id}/...
drop policy if exists "exports_owner_select" on storage.objects;
create policy "exports_owner_select"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'exports'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "exports_owner_insert" on storage.objects;
create policy "exports_owner_insert"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'exports'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "exports_owner_delete" on storage.objects;
create policy "exports_owner_delete"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'exports'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "school_assets_owner_select" on storage.objects;
create policy "school_assets_owner_select"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'school-assets'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "school_assets_owner_insert" on storage.objects;
create policy "school_assets_owner_insert"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'school-assets'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "school_assets_owner_update" on storage.objects;
create policy "school_assets_owner_update"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'school-assets'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'school-assets'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "school_assets_owner_delete" on storage.objects;
create policy "school_assets_owner_delete"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'school-assets'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
