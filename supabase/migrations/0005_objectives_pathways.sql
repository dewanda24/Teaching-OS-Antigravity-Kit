-- 0005_objectives_pathways.sql
-- Tabel learning_objectives (TP), learning_pathways (ATP), learning_pathway_items, dan RLS.

-- 1. learning_objectives (TP)
create table public.learning_objectives (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  learning_outcome_id uuid not null references public.learning_outcomes(id) on delete restrict,
  code text not null,
  description text not null,
  sequence_number integer not null default 1 check (sequence_number > 0),
  approval_status text not null default 'draft' check (
    approval_status in ('draft', 'approved')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, code)
);

create index learning_objectives_project_seq_idx
  on public.learning_objectives (project_id, sequence_number);

create trigger learning_objectives_set_updated_at
  before update on public.learning_objectives
  for each row
  execute function public.set_updated_at();

alter table public.learning_objectives enable row level security;

create policy "learning_objectives_owner_all"
  on public.learning_objectives
  for all
  to authenticated
  using (public.owns_project(project_id))
  with check (public.owns_project(project_id));

-- 2. learning_pathways (ATP — D3)
create table public.learning_pathways (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index learning_pathways_project_idx
  on public.learning_pathways (project_id, created_at desc);

create trigger learning_pathways_set_updated_at
  before update on public.learning_pathways
  for each row
  execute function public.set_updated_at();

alter table public.learning_pathways enable row level security;

create policy "learning_pathways_owner_all"
  on public.learning_pathways
  for all
  to authenticated
  using (public.owns_project(project_id))
  with check (public.owns_project(project_id));

create or replace function public.owns_pathway(p_pathway_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.learning_pathways
    where id = p_pathway_id
      and public.owns_project(project_id)
  );
$$;

revoke all on function public.owns_pathway(uuid) from public, anon;
grant execute on function public.owns_pathway(uuid) to authenticated;

-- 3. learning_pathway_items (urutan TP di dalam ATP)
create table public.learning_pathway_items (
  id uuid primary key default gen_random_uuid(),
  pathway_id uuid not null references public.learning_pathways(id) on delete cascade,
  learning_objective_id uuid not null references public.learning_objectives(id) on delete cascade,
  sequence_number integer not null check (sequence_number > 0),
  created_at timestamptz not null default now(),
  unique (pathway_id, learning_objective_id)
);

create index learning_pathway_items_pathway_seq_idx
  on public.learning_pathway_items (pathway_id, sequence_number);

alter table public.learning_pathway_items enable row level security;

create policy "learning_pathway_items_owner_all"
  on public.learning_pathway_items
  for all
  to authenticated
  using (public.owns_pathway(pathway_id))
  with check (public.owns_pathway(pathway_id));
