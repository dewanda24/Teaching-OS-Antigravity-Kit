-- 0012_rls_and_fk_optimizations.sql
-- Optimasi Supabase Performance Advisors:
-- 1) Bungkus auth.uid() menjadi (select auth.uid()) pada 18 policy RLS (lint 0003_auth_rls_initplan).
-- 2) Tambahkan 6 covering index pada foreign key (lint 0001_unindexed_foreign_keys).

-- 1. profiles
alter policy "profiles_select_own" on public.profiles
  using (id = (select auth.uid()));

alter policy "profiles_update_own" on public.profiles
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- 2. projects
alter policy "projects_select_own" on public.projects
  using (user_id = (select auth.uid()) and deleted_at is null);

alter policy "projects_insert_own" on public.projects
  with check (user_id = (select auth.uid()) and deleted_at is null);

alter policy "projects_update_own" on public.projects
  using (user_id = (select auth.uid()) and deleted_at is null)
  with check (user_id = (select auth.uid()));

-- 3. curriculum_versions
alter policy "curriculum_versions_select_visible" on public.curriculum_versions
  using (created_by is null or created_by = (select auth.uid()));

alter policy "curriculum_versions_insert_own" on public.curriculum_versions
  with check (created_by = (select auth.uid()));

alter policy "curriculum_versions_update_own" on public.curriculum_versions
  using (created_by = (select auth.uid()))
  with check (created_by = (select auth.uid()));

alter policy "curriculum_versions_delete_own" on public.curriculum_versions
  using (created_by = (select auth.uid()));

-- 4. curriculum_references
alter policy "curriculum_references_select_visible" on public.curriculum_references
  using (
    (created_by is null or created_by = (select auth.uid()))
    and public.can_read_curriculum_version(curriculum_version_id)
  );

alter policy "curriculum_references_insert_own" on public.curriculum_references
  with check (
    created_by = (select auth.uid())
    and public.can_read_curriculum_version(curriculum_version_id)
  );

alter policy "curriculum_references_update_own" on public.curriculum_references
  using (created_by = (select auth.uid()))
  with check (created_by = (select auth.uid()));

alter policy "curriculum_references_delete_own" on public.curriculum_references
  using (created_by = (select auth.uid()));

-- 5. module_versions
alter policy "module_versions_insert_own" on public.module_versions
  with check (public.owns_module(module_id) and created_by = (select auth.uid()));

-- 6. ai_generations
alter policy "ai_generations_owner_all" on public.ai_generations
  using (user_id = (select auth.uid()) and public.owns_project(project_id))
  with check (user_id = (select auth.uid()) and public.owns_project(project_id));

-- 7. ai_usage_daily
alter policy "ai_usage_daily_select_own" on public.ai_usage_daily
  using (user_id = (select auth.uid()));

alter policy "ai_usage_daily_insert_own" on public.ai_usage_daily
  with check (user_id = (select auth.uid()));

alter policy "ai_usage_daily_update_own" on public.ai_usage_daily
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- 8. Covering indexes untuk foreign key yang sebelumnya belum berindeks
create index if not exists ai_generations_module_id_idx
  on public.ai_generations (module_id);

create index if not exists ai_generations_target_section_id_idx
  on public.ai_generations (target_section_id);

create index if not exists curriculum_references_created_by_idx
  on public.curriculum_references (created_by);

create index if not exists learning_objectives_outcome_id_idx
  on public.learning_objectives (learning_outcome_id);

create index if not exists learning_pathway_items_objective_id_idx
  on public.learning_pathway_items (learning_objective_id);

create index if not exists module_versions_created_by_idx
  on public.module_versions (created_by);
