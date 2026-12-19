import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  EducationLevel,
  Grade,
  Phase,
  ProjectStatus,
} from "@/lib/constants/learning";
import type {
  CreateProjectInput,
  ProjectListQuery,
  UpdateProjectInput,
} from "@/schemas/project";

export interface ProjectRecord {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  education_level: EducationLevel;
  phase: Phase;
  grade: Grade;
  subject: string;
  topic: string;
  allocation_minutes: number;
  status: ProjectStatus;
  learner_characteristics: string | null;
  learning_model: string | null;
  facilities: string | null;
  curriculum_version_id: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectDependencies {
  modules: number;
  objectives: number;
}

export interface ProjectListResult {
  items: ProjectRecord[];
  nextCursor: string | null;
}

export interface ProjectDeleteResult {
  id: string;
  deleted_at: string;
  dependencies: ProjectDependencies;
}

const PROJECT_COLUMNS =
  "id, user_id, name, description, education_level, phase, grade, subject, topic, allocation_minutes, status, learner_characteristics, learning_model, facilities, curriculum_version_id, deleted_at, created_at, updated_at";

function toNullable(value: string | undefined): string | null {
  if (value === undefined) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function isMissingRelationError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = "code" in error ? String(error.code) : "";
  return code === "42P01" || code === "PGRST205";
}

export async function listProjects(
  supabase: SupabaseClient,
  userId: string,
  query: Partial<ProjectListQuery> = {}
): Promise<ProjectListResult> {
  const limit = query.limit ?? 20;

  let builder = supabase
    .from("projects")
    .select(PROJECT_COLUMNS)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .order("updated_at", { ascending: false })
    .limit(limit + 1);

  if (query.cursor) {
    builder = builder.lt("updated_at", query.cursor);
  }

  const { data, error } = await builder;
  if (error) {
    throw error;
  }

  const rows = (data ?? []) as ProjectRecord[];
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore ? (items[items.length - 1]?.updated_at ?? null) : null;

  return { items, nextCursor };
}

export async function getProjectById(
  supabase: SupabaseClient,
  userId: string,
  projectId: string
): Promise<ProjectRecord | null> {
  const { data, error } = await supabase
    .from("projects")
    .select(PROJECT_COLUMNS)
    .eq("id", projectId)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data as ProjectRecord | null;
}

export async function createProject(
  supabase: SupabaseClient,
  userId: string,
  input: CreateProjectInput
): Promise<ProjectRecord> {
  const { data, error } = await supabase
    .from("projects")
    .insert({
      user_id: userId,
      name: input.name.trim(),
      description: toNullable(input.description),
      education_level: input.education_level,
      phase: input.phase,
      grade: input.grade,
      subject: input.subject.trim(),
      topic: input.topic.trim(),
      allocation_minutes: input.allocation_minutes,
      status: input.status ?? "draft",
      learner_characteristics: toNullable(input.learner_characteristics),
      learning_model: toNullable(input.learning_model),
      facilities: toNullable(input.facilities),
      curriculum_version_id: toNullable(input.curriculum_version_id),
    })
    .select(PROJECT_COLUMNS)
    .single();

  if (error) {
    throw error;
  }

  return data as ProjectRecord;
}

export async function updateProject(
  supabase: SupabaseClient,
  userId: string,
  projectId: string,
  input: UpdateProjectInput
): Promise<ProjectRecord | null> {
  const patch: Record<string, unknown> = {};

  if (input.name !== undefined) patch.name = input.name.trim();
  if (input.description !== undefined)
    patch.description = toNullable(input.description);
  if (input.education_level !== undefined)
    patch.education_level = input.education_level;
  if (input.phase !== undefined) patch.phase = input.phase;
  if (input.grade !== undefined) patch.grade = input.grade;
  if (input.subject !== undefined) patch.subject = input.subject.trim();
  if (input.topic !== undefined) patch.topic = input.topic.trim();
  if (input.allocation_minutes !== undefined)
    patch.allocation_minutes = input.allocation_minutes;
  if (input.status !== undefined) patch.status = input.status;
  if (input.learner_characteristics !== undefined)
    patch.learner_characteristics = toNullable(input.learner_characteristics);
  if (input.learning_model !== undefined)
    patch.learning_model = toNullable(input.learning_model);
  if (input.facilities !== undefined)
    patch.facilities = toNullable(input.facilities);
  if (input.curriculum_version_id !== undefined)
    patch.curriculum_version_id = toNullable(input.curriculum_version_id);

  const { data, error } = await supabase
    .from("projects")
    .update(patch)
    .eq("id", projectId)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .select(PROJECT_COLUMNS)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data as ProjectRecord | null;
}

async function countDependentTable(
  supabase: SupabaseClient,
  table: "modules" | "learning_objectives",
  projectId: string,
  hasSoftDelete: boolean
): Promise<number> {
  let query = supabase
    .from(table)
    .select("id", { count: "exact", head: true })
    .eq("project_id", projectId);

  if (hasSoftDelete) {
    query = query.is("deleted_at", null);
  }

  const { count, error } = await query;
  if (error) {
    if (isMissingRelationError(error)) {
      return 0;
    }
    throw error;
  }

  return count ?? 0;
}

export async function getProjectDependencies(
  supabase: SupabaseClient,
  userId: string,
  projectId: string
): Promise<ProjectDependencies | null> {
  const existing = await getProjectById(supabase, userId, projectId);
  if (!existing) {
    return null;
  }

  const [modules, objectives] = await Promise.all([
    countDependentTable(supabase, "modules", projectId, true),
    countDependentTable(supabase, "learning_objectives", projectId, false),
  ]);

  return { modules, objectives };
}

export async function softDeleteProject(
  supabase: SupabaseClient,
  userId: string,
  projectId: string
): Promise<ProjectDeleteResult | null> {
  const dependencies = await getProjectDependencies(supabase, userId, projectId);
  if (!dependencies) {
    return null;
  }

  const deletedAt = new Date().toISOString();

  const { data, error } = await supabase
    .from("projects")
    .update({ deleted_at: deletedAt })
    .eq("id", projectId)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .select("id, deleted_at")
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (!data) {
    return null;
  }

  return {
    id: data.id as string,
    deleted_at: (data.deleted_at as string) ?? deletedAt,
    dependencies,
  };
}
