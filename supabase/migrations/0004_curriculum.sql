-- 0004_curriculum.sql
-- Tabel curriculum_versions, learning_outcomes (CP), curriculum_references,
-- penambahan projects.curriculum_version_id, RLS, serta hardening hak execute fungsi helper.

-- Hardening Security Advisor pada fungsi Phase 2
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.owns_project(uuid) from public, anon;
grant execute on function public.owns_project(uuid) to authenticated;

-- 1. curriculum_versions (created_by null = data resmi, read-only dari aplikasi)
create table public.curriculum_versions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  version text not null,
  effective_year integer check (
    effective_year is null or (effective_year >= 2000 and effective_year <= 2100)
  ),
  source_name text not null,
  source_url text,
  created_by uuid references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index curriculum_versions_created_by_idx
  on public.curriculum_versions (created_by, created_at desc);

create trigger curriculum_versions_set_updated_at
  before update on public.curriculum_versions
  for each row
  execute function public.set_updated_at();

alter table public.curriculum_versions enable row level security;

create policy "curriculum_versions_select_visible"
  on public.curriculum_versions
  for select
  to authenticated
  using (created_by is null or created_by = auth.uid());

create policy "curriculum_versions_insert_own"
  on public.curriculum_versions
  for insert
  to authenticated
  with check (created_by = auth.uid());

create policy "curriculum_versions_update_own"
  on public.curriculum_versions
  for update
  to authenticated
  using (created_by = auth.uid())
  with check (created_by = auth.uid());

create policy "curriculum_versions_delete_own"
  on public.curriculum_versions
  for delete
  to authenticated
  using (created_by = auth.uid());

-- Helper RLS untuk tabel anak curriculum_versions
create or replace function public.can_read_curriculum_version(p_version_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.curriculum_versions
    where id = p_version_id
      and (created_by is null or created_by = auth.uid())
  );
$$;

create or replace function public.owns_curriculum_version(p_version_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.curriculum_versions
    where id = p_version_id
      and created_by = auth.uid()
  );
$$;

revoke all on function public.can_read_curriculum_version(uuid) from public, anon;
grant execute on function public.can_read_curriculum_version(uuid) to authenticated;

revoke all on function public.owns_curriculum_version(uuid) from public, anon;
grant execute on function public.owns_curriculum_version(uuid) to authenticated;

-- 2. learning_outcomes (CP)
create table public.learning_outcomes (
  id uuid primary key default gen_random_uuid(),
  curriculum_version_id uuid not null references public.curriculum_versions(id) on delete cascade,
  subject text not null default 'Informatika',
  phase text not null check (phase in ('D', 'E', 'F')),
  element text,
  description text not null,
  source_reference text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index learning_outcomes_version_phase_idx
  on public.learning_outcomes (curriculum_version_id, phase);

create trigger learning_outcomes_set_updated_at
  before update on public.learning_outcomes
  for each row
  execute function public.set_updated_at();

alter table public.learning_outcomes enable row level security;

create policy "learning_outcomes_select_visible"
  on public.learning_outcomes
  for select
  to authenticated
  using (public.can_read_curriculum_version(curriculum_version_id));

create policy "learning_outcomes_insert_own"
  on public.learning_outcomes
  for insert
  to authenticated
  with check (public.owns_curriculum_version(curriculum_version_id));

create policy "learning_outcomes_update_own"
  on public.learning_outcomes
  for update
  to authenticated
  using (public.owns_curriculum_version(curriculum_version_id))
  with check (public.owns_curriculum_version(curriculum_version_id));

create policy "learning_outcomes_delete_own"
  on public.learning_outcomes
  for delete
  to authenticated
  using (public.owns_curriculum_version(curriculum_version_id));

-- 3. curriculum_references (D4)
create table public.curriculum_references (
  id uuid primary key default gen_random_uuid(),
  curriculum_version_id uuid not null references public.curriculum_versions(id) on delete cascade,
  title text not null,
  reference_type text not null check (
    reference_type in ('regulation', 'curriculum_document', 'guideline', 'other')
  ),
  source_name text not null,
  source_url text,
  page_or_section text,
  note text,
  created_by uuid references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index curriculum_references_version_idx
  on public.curriculum_references (curriculum_version_id, created_at desc);

create trigger curriculum_references_set_updated_at
  before update on public.curriculum_references
  for each row
  execute function public.set_updated_at();

alter table public.curriculum_references enable row level security;

create policy "curriculum_references_select_visible"
  on public.curriculum_references
  for select
  to authenticated
  using (
    (created_by is null or created_by = auth.uid())
    and public.can_read_curriculum_version(curriculum_version_id)
  );

create policy "curriculum_references_insert_own"
  on public.curriculum_references
  for insert
  to authenticated
  with check (
    created_by = auth.uid()
    and public.can_read_curriculum_version(curriculum_version_id)
  );

create policy "curriculum_references_update_own"
  on public.curriculum_references
  for update
  to authenticated
  using (created_by = auth.uid())
  with check (created_by = auth.uid());

create policy "curriculum_references_delete_own"
  on public.curriculum_references
  for delete
  to authenticated
  using (created_by = auth.uid());

-- 4. Hubungkan projects ke curriculum_versions (sesuai perbaikan urutan migration)
alter table public.projects
  add column if not exists curriculum_version_id uuid
  references public.curriculum_versions(id) on delete set null;

create index if not exists projects_curriculum_version_idx
  on public.projects (curriculum_version_id);
