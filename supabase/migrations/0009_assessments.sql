-- 0009_assessments.sql
-- Tabel assessments, assessment_items, assessment_objectives, rubrics,
-- fungsi helper owns_assessment() & owns_assessment_item(), dan RLS.

-- 1. assessments
create table public.assessments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  module_id uuid not null references public.modules(id) on delete cascade,
  title text not null,
  assessment_type text not null check (
    assessment_type in ('diagnostic', 'formative', 'summative')
  ),
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index assessments_module_idx
  on public.assessments (module_id, created_at desc);

create index assessments_project_idx
  on public.assessments (project_id);

create trigger assessments_set_updated_at
  before update on public.assessments
  for each row
  execute function public.set_updated_at();

alter table public.assessments enable row level security;

create policy "assessments_owner_all"
  on public.assessments
  for all
  to authenticated
  using (public.owns_project(project_id) and public.owns_module(module_id))
  with check (public.owns_project(project_id) and public.owns_module(module_id));

create or replace function public.owns_assessment(p_assessment_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.assessments
    where id = p_assessment_id
      and public.owns_project(project_id)
      and public.owns_module(module_id)
  );
$$;

revoke all on function public.owns_assessment(uuid) from public, anon;
grant execute on function public.owns_assessment(uuid) to authenticated;

-- 2. assessment_items
create table public.assessment_items (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.assessments(id) on delete cascade,
  question_type text not null check (
    question_type in (
      'multiple_choice',
      'true_false',
      'short_answer',
      'essay',
      'practical',
      'project',
      'observation'
    )
  ),
  question text not null,
  options jsonb,
  answer_key text not null default '',
  explanation text not null default '',
  score numeric(8, 2) not null default 10 check (score >= 0),
  sequence_number integer not null default 1 check (sequence_number > 0),
  approval_status text not null default 'draft' check (
    approval_status in ('draft', 'approved')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index assessment_items_assessment_seq_idx
  on public.assessment_items (assessment_id, sequence_number);

create trigger assessment_items_set_updated_at
  before update on public.assessment_items
  for each row
  execute function public.set_updated_at();

alter table public.assessment_items enable row level security;

create policy "assessment_items_owner_all"
  on public.assessment_items
  for all
  to authenticated
  using (public.owns_assessment(assessment_id))
  with check (public.owns_assessment(assessment_id));

create or replace function public.owns_assessment_item(p_item_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.assessment_items
    where id = p_item_id
      and public.owns_assessment(assessment_id)
  );
$$;

revoke all on function public.owns_assessment_item(uuid) from public, anon;
grant execute on function public.owns_assessment_item(uuid) to authenticated;

-- 3. assessment_objectives (relasi many-to-many soal <-> TP)
create table public.assessment_objectives (
  id uuid primary key default gen_random_uuid(),
  assessment_item_id uuid not null references public.assessment_items(id) on delete cascade,
  learning_objective_id uuid not null references public.learning_objectives(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (assessment_item_id, learning_objective_id)
);

create index assessment_objectives_item_idx
  on public.assessment_objectives (assessment_item_id);

create index assessment_objectives_objective_idx
  on public.assessment_objectives (learning_objective_id);

alter table public.assessment_objectives enable row level security;

create policy "assessment_objectives_owner_all"
  on public.assessment_objectives
  for all
  to authenticated
  using (public.owns_assessment_item(assessment_item_id))
  with check (public.owns_assessment_item(assessment_item_id));

-- 4. rubrics (satu rubrik utama per asesmen)
create table public.rubrics (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null unique references public.assessments(id) on delete cascade,
  title text not null,
  criteria jsonb not null default '[]'::jsonb,
  achievement_criteria jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger rubrics_set_updated_at
  before update on public.rubrics
  for each row
  execute function public.set_updated_at();

alter table public.rubrics enable row level security;

create policy "rubrics_owner_all"
  on public.rubrics
  for all
  to authenticated
  using (public.owns_assessment(assessment_id))
  with check (public.owns_assessment(assessment_id));
