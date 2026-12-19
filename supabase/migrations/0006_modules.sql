-- 0006_modules.sql
-- Tabel modules (soft delete), module_sections (12 jenis section), module_versions (snapshot append-only),
-- fungsi helper owns_module(), dan RLS.

-- 1. modules
create table public.modules (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null,
  status text not null default 'draft' check (
    status in ('draft', 'in_review', 'approved')
  ),
  version_number integer not null default 1 check (version_number >= 1),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index modules_project_deleted_updated_idx
  on public.modules (project_id, deleted_at, updated_at desc);

create trigger modules_set_updated_at
  before update on public.modules
  for each row
  execute function public.set_updated_at();

alter table public.modules enable row level security;

create policy "modules_select_own"
  on public.modules
  for select
  to authenticated
  using (public.owns_project(project_id) and deleted_at is null);

create policy "modules_insert_own"
  on public.modules
  for insert
  to authenticated
  with check (public.owns_project(project_id) and deleted_at is null);

-- Policy UPDATE terpisah agar soft delete (deleted_at = now()) diizinkan untuk pemilik.
create policy "modules_update_own"
  on public.modules
  for update
  to authenticated
  using (public.owns_project(project_id) and deleted_at is null)
  with check (public.owns_project(project_id));

-- Helper RLS untuk tabel anak modules
create or replace function public.owns_module(p_module_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.modules
    where id = p_module_id
      and deleted_at is null
      and public.owns_project(project_id)
  );
$$;

revoke all on function public.owns_module(uuid) from public, anon;
grant execute on function public.owns_module(uuid) to authenticated;

-- 2. module_sections (12 jenis section standar sesuai keputusan D13)
create table public.module_sections (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.modules(id) on delete cascade,
  section_type text not null check (
    section_type in (
      'general_information',
      'initial_competence',
      'profile_dimensions',
      'learning_objectives',
      'meaningful_understanding',
      'trigger_questions',
      'learning_material',
      'learning_activities',
      'assessment',
      'enrichment',
      'reflection',
      'references'
    )
  ),
  title text not null,
  content jsonb not null default '{}'::jsonb,
  sequence_number integer not null check (sequence_number > 0),
  status text not null default 'empty' check (
    status in ('empty', 'draft', 'approved')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (module_id, section_type)
);

create index module_sections_module_seq_idx
  on public.module_sections (module_id, sequence_number);

create trigger module_sections_set_updated_at
  before update on public.module_sections
  for each row
  execute function public.set_updated_at();

alter table public.module_sections enable row level security;

create policy "module_sections_owner_all"
  on public.module_sections
  for all
  to authenticated
  using (public.owns_module(module_id))
  with check (public.owns_module(module_id));

-- 3. module_versions (riwayat snapshot JSONB, append-only — D7)
create table public.module_versions (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.modules(id) on delete cascade,
  version_number integer not null check (version_number >= 1),
  snapshot jsonb not null,
  label text,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (module_id, version_number)
);

create index module_versions_module_version_idx
  on public.module_versions (module_id, version_number desc);

alter table public.module_versions enable row level security;

create policy "module_versions_select_own"
  on public.module_versions
  for select
  to authenticated
  using (public.owns_module(module_id));

create policy "module_versions_insert_own"
  on public.module_versions
  for insert
  to authenticated
  with check (
    public.owns_module(module_id)
    and created_by = auth.uid()
  );
