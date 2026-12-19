-- 0003_projects.sql
-- Tabel projects (dengan soft delete), fungsi helper owns_project(), dan RLS.
-- Catatan: kolom curriculum_version_id ditambahkan di 0004_curriculum.sql (Phase 3).

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  description text,
  education_level text not null check (education_level in ('SMA', 'SMK')),
  phase text not null check (phase in ('E', 'F')),
  grade text not null check (grade in ('X', 'XI', 'XII')),
  subject text not null default 'Informatika',
  topic text not null,
  allocation_minutes integer not null check (allocation_minutes > 0),
  status text not null default 'draft' check (status in ('draft', 'active', 'archived')),
  learner_characteristics text,
  learning_model text,
  facilities text,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index projects_user_deleted_updated_idx
  on public.projects (user_id, deleted_at, updated_at desc);

create trigger projects_set_updated_at
  before update on public.projects
  for each row
  execute function public.set_updated_at();

create or replace function public.owns_project(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.projects
    where id = p_project_id
      and user_id = auth.uid()
      and deleted_at is null
  );
$$;

alter table public.projects enable row level security;

create policy "projects_select_own"
  on public.projects
  for select
  to authenticated
  using (user_id = auth.uid() and deleted_at is null);

create policy "projects_insert_own"
  on public.projects
  for insert
  to authenticated
  with check (user_id = auth.uid() and deleted_at is null);

-- Policy UPDATE terpisah tanpa syarat deleted_at is null di WITH CHECK
-- agar operasi soft delete (UPDATE projects SET deleted_at = now()) diizinkan bagi pemilik.
create policy "projects_update_own"
  on public.projects
  for update
  to authenticated
  using (user_id = auth.uid() and deleted_at is null)
  with check (user_id = auth.uid());
