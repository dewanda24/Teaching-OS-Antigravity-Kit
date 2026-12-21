-- 0008_activities.sql
-- Tabel activities, activity_objectives (many-to-many aktivitas <-> TP),
-- fungsi helper owns_activity(), dan RLS.

-- 1. activities
create table public.activities (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  module_id uuid not null references public.modules(id) on delete cascade,
  title text not null,
  description text,
  instructions text not null default '',
  activity_type text not null default 'guided_practice',
  stage text not null check (stage in ('opening', 'core', 'closing')),
  learning_model text,
  method text,
  media_resources text,
  duration_minutes integer not null default 0 check (duration_minutes >= 0),
  sequence_number integer not null default 1 check (sequence_number > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index activities_module_seq_idx
  on public.activities (module_id, sequence_number);

create index activities_project_idx
  on public.activities (project_id);

create trigger activities_set_updated_at
  before update on public.activities
  for each row
  execute function public.set_updated_at();

alter table public.activities enable row level security;

create policy "activities_owner_all"
  on public.activities
  for all
  to authenticated
  using (public.owns_project(project_id) and public.owns_module(module_id))
  with check (public.owns_project(project_id) and public.owns_module(module_id));

-- Helper RLS untuk tabel anak activities
create or replace function public.owns_activity(p_activity_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.activities
    where id = p_activity_id
      and public.owns_project(project_id)
      and public.owns_module(module_id)
  );
$$;

revoke all on function public.owns_activity(uuid) from public, anon;
grant execute on function public.owns_activity(uuid) to authenticated;

-- 2. activity_objectives (relasi many-to-many aktivitas <-> TP)
create table public.activity_objectives (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activities(id) on delete cascade,
  learning_objective_id uuid not null references public.learning_objectives(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (activity_id, learning_objective_id)
);

create index activity_objectives_activity_idx
  on public.activity_objectives (activity_id);

create index activity_objectives_objective_idx
  on public.activity_objectives (learning_objective_id);

alter table public.activity_objectives enable row level security;

create policy "activity_objectives_owner_all"
  on public.activity_objectives
  for all
  to authenticated
  using (public.owns_activity(activity_id))
  with check (public.owns_activity(activity_id));
