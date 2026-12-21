-- 0010_audits.sql
-- Tabel audits (Module Auditor: hasil pemeriksaan rule-based dan AI) + RLS.

create table public.audits (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  module_id uuid not null references public.modules(id) on delete cascade,
  audit_type text not null default 'rule_based' check (
    audit_type in ('rule_based', 'ai')
  ),
  status text not null default 'completed' check (
    status in ('running', 'completed', 'failed')
  ),
  summary text not null default '',
  findings jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index audits_module_created_idx
  on public.audits (module_id, created_at desc);

create index audits_project_created_idx
  on public.audits (project_id, created_at desc);

alter table public.audits enable row level security;

create policy "audits_owner_all"
  on public.audits
  for all
  to authenticated
  using (public.owns_project(project_id) and public.owns_module(module_id))
  with check (public.owns_project(project_id) and public.owns_module(module_id));
