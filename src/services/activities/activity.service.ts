import type { SupabaseClient } from "@supabase/supabase-js";
import type { ApiErrorCode } from "@/lib/api-response";
import type {
  ActivityStage,
  CreateActivityInput,
  UpdateActivityInput,
} from "@/schemas/activity";
import { listObjectivesByProject } from "@/services/curriculum/curriculum.service";
import { getProjectById } from "@/services/projects/project.service";

export class ActivityServiceError extends Error {
  readonly code: ApiErrorCode;
  readonly details?: unknown;

  constructor(code: ApiErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = "ActivityServiceError";
    this.code = code;
    this.details = details;
  }
}

export interface ActivityRecord {
  id: string;
  project_id: string;
  module_id: string;
  title: string;
  description: string | null;
  instructions: string;
  activity_type: string;
  stage: ActivityStage;
  learning_model: string | null;
  method: string | null;
  media_resources: string | null;
  duration_minutes: number;
  sequence_number: number;
  created_at: string;
  updated_at: string;
}

export interface ActivityWithObjectives extends ActivityRecord {
  objective_ids: string[];
}

export interface ActivityDurationSummary {
  allocation_minutes: number;
  total_minutes: number;
  remaining_minutes: number;
  by_stage: Record<ActivityStage, number>;
  status: "under" | "exact" | "over";
}

export interface ActivityListWithSummary {
  items: ActivityWithObjectives[];
  summary: ActivityDurationSummary;
  mapped_objective_ids: string[];
  unmapped_objective_ids: string[];
}

const ACTIVITY_COLUMNS =
  "id, project_id, module_id, title, description, instructions, activity_type, stage, learning_model, method, media_resources, duration_minutes, sequence_number, created_at, updated_at";

function toNullable(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function calculateActivityDurationSummary(
  activities: Array<Pick<ActivityRecord, "stage" | "duration_minutes">>,
  allocationMinutes: number
): ActivityDurationSummary {
  const byStage: Record<ActivityStage, number> = {
    opening: 0,
    core: 0,
    closing: 0,
  };

  let totalMinutes = 0;
  for (const act of activities) {
    const duration = Math.max(0, Number(act.duration_minutes) || 0);
    totalMinutes += duration;
    byStage[act.stage] += duration;
  }

  const remainingMinutes = allocationMinutes - totalMinutes;
  const status: ActivityDurationSummary["status"] =
    totalMinutes > allocationMinutes
      ? "over"
      : totalMinutes === allocationMinutes
        ? "exact"
        : "under";

  return {
    allocation_minutes: allocationMinutes,
    total_minutes: totalMinutes,
    remaining_minutes: remainingMinutes,
    by_stage: byStage,
    status,
  };
}

async function getOwnedModuleContext(
  supabase: SupabaseClient,
  userId: string,
  moduleId: string
): Promise<{ moduleId: string; projectId: string; allocationMinutes: number }> {
  const { data, error } = await supabase
    .from("modules")
    .select("id, project_id, deleted_at")
    .eq("id", moduleId)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) throw error;
  const mod = data as { id: string; project_id: string } | null;
  if (!mod) {
    throw new ActivityServiceError("NOT_FOUND", "Modul ajar tidak ditemukan.");
  }

  const project = await getProjectById(supabase, userId, mod.project_id);
  if (!project) {
    throw new ActivityServiceError("NOT_FOUND", "Modul ajar tidak ditemukan.");
  }

  return {
    moduleId: mod.id,
    projectId: project.id,
    allocationMinutes: project.allocation_minutes,
  };
}

async function getOwnedActivityOrThrow(
  supabase: SupabaseClient,
  userId: string,
  activityId: string
): Promise<ActivityRecord> {
  const { data, error } = await supabase
    .from("activities")
    .select(ACTIVITY_COLUMNS)
    .eq("id", activityId)
    .maybeSingle();

  if (error) throw error;
  const activity = data as ActivityRecord | null;
  if (!activity) {
    throw new ActivityServiceError("NOT_FOUND", "Aktivitas tidak ditemukan.");
  }

  const project = await getProjectById(supabase, userId, activity.project_id);
  if (!project) {
    throw new ActivityServiceError("NOT_FOUND", "Aktivitas tidak ditemukan.");
  }

  return activity;
}

async function loadObjectiveIdsMap(
  supabase: SupabaseClient,
  activityIds: string[]
): Promise<Map<string, string[]>> {
  const map = new Map<string, string[]>();
  for (const id of activityIds) {
    map.set(id, []);
  }
  if (activityIds.length === 0) return map;

  for (const activityId of activityIds) {
    const { data, error } = await supabase
      .from("activity_objectives")
      .select("activity_id, learning_objective_id")
      .eq("activity_id", activityId);

    if (error) throw error;
    const ids = (
      (data ?? []) as Array<{
        activity_id: string;
        learning_objective_id: string;
      }>
    ).map((row) => row.learning_objective_id);
    map.set(activityId, ids);
  }

  return map;
}

export async function listActivitiesByModule(
  supabase: SupabaseClient,
  userId: string,
  moduleId: string
): Promise<ActivityListWithSummary> {
  const ctx = await getOwnedModuleContext(supabase, userId, moduleId);

  const [{ data, error }, projectObjectives] = await Promise.all([
    supabase
      .from("activities")
      .select(ACTIVITY_COLUMNS)
      .eq("module_id", ctx.moduleId)
      .eq("project_id", ctx.projectId)
      .order("sequence_number", { ascending: true }),
    listObjectivesByProject(supabase, userId, ctx.projectId).catch(() => []),
  ]);

  if (error) throw error;
  const rows = (data ?? []) as ActivityRecord[];

  const objMap = await loadObjectiveIdsMap(
    supabase,
    rows.map((r) => r.id)
  );

  const items: ActivityWithObjectives[] = rows.map((row) => ({
    ...row,
    objective_ids: objMap.get(row.id) ?? [],
  }));

  const mappedSet = new Set<string>();
  for (const item of items) {
    for (const objId of item.objective_ids) {
      mappedSet.add(objId);
    }
  }

  const mappedObjectiveIds = Array.from(mappedSet);
  const unmappedObjectiveIds = projectObjectives
    .map((o) => o.id)
    .filter((id) => !mappedSet.has(id));

  return {
    items,
    summary: calculateActivityDurationSummary(items, ctx.allocationMinutes),
    mapped_objective_ids: mappedObjectiveIds,
    unmapped_objective_ids: unmappedObjectiveIds,
  };
}

export async function createActivity(
  supabase: SupabaseClient,
  userId: string,
  moduleId: string,
  input: CreateActivityInput
): Promise<ActivityWithObjectives> {
  const ctx = await getOwnedModuleContext(supabase, userId, moduleId);

  const { data: existingData, error: existingError } = await supabase
    .from("activities")
    .select("sequence_number")
    .eq("module_id", ctx.moduleId)
    .eq("project_id", ctx.projectId);

  if (existingError) throw existingError;
  const maxSeq = ((existingData ?? []) as Array<{ sequence_number: number }>).reduce(
    (max, item) => Math.max(max, item.sequence_number),
    0
  );

  const { data, error } = await supabase
    .from("activities")
    .insert({
      project_id: ctx.projectId,
      module_id: ctx.moduleId,
      title: input.title.trim(),
      description: toNullable(input.description),
      instructions: input.instructions.trim(),
      activity_type: input.activity_type,
      stage: input.stage,
      learning_model: toNullable(input.learning_model),
      method: toNullable(input.method),
      media_resources: toNullable(input.media_resources),
      duration_minutes: input.duration_minutes,
      sequence_number: maxSeq + 1,
    })
    .select(ACTIVITY_COLUMNS)
    .single();

  if (error) throw error;

  return {
    ...(data as ActivityRecord),
    objective_ids: [],
  };
}

export async function updateActivity(
  supabase: SupabaseClient,
  userId: string,
  activityId: string,
  input: UpdateActivityInput
): Promise<ActivityWithObjectives> {
  const existing = await getOwnedActivityOrThrow(supabase, userId, activityId);

  const patch: Record<string, unknown> = {};
  if (input.title !== undefined) patch.title = input.title.trim();
  if (input.description !== undefined)
    patch.description = toNullable(input.description);
  if (input.instructions !== undefined)
    patch.instructions = input.instructions.trim();
  if (input.activity_type !== undefined)
    patch.activity_type = input.activity_type;
  if (input.stage !== undefined) patch.stage = input.stage;
  if (input.learning_model !== undefined)
    patch.learning_model = toNullable(input.learning_model);
  if (input.method !== undefined) patch.method = toNullable(input.method);
  if (input.media_resources !== undefined)
    patch.media_resources = toNullable(input.media_resources);
  if (input.duration_minutes !== undefined)
    patch.duration_minutes = input.duration_minutes;

  const { data, error } = await supabase
    .from("activities")
    .update(patch)
    .eq("id", existing.id)
    .eq("project_id", existing.project_id)
    .select(ACTIVITY_COLUMNS)
    .single();

  if (error) throw error;

  const objMap = await loadObjectiveIdsMap(supabase, [existing.id]);

  return {
    ...(data as ActivityRecord),
    objective_ids: objMap.get(existing.id) ?? [],
  };
}

export async function deleteActivity(
  supabase: SupabaseClient,
  userId: string,
  activityId: string
): Promise<{ id: string }> {
  const existing = await getOwnedActivityOrThrow(supabase, userId, activityId);

  const { error } = await supabase
    .from("activities")
    .delete()
    .eq("id", existing.id)
    .eq("project_id", existing.project_id);

  if (error) throw error;
  return { id: existing.id };
}

export async function reorderActivities(
  supabase: SupabaseClient,
  userId: string,
  moduleId: string,
  orderedIds: string[]
): Promise<ActivityListWithSummary> {
  const ctx = await getOwnedModuleContext(supabase, userId, moduleId);

  const { data: existingData, error: existingError } = await supabase
    .from("activities")
    .select("id")
    .eq("module_id", ctx.moduleId)
    .eq("project_id", ctx.projectId);

  if (existingError) throw existingError;

  const existingIds = new Set(
    ((existingData ?? []) as Array<{ id: string }>).map((row) => row.id)
  );
  const uniqueRequested = new Set(orderedIds);

  if (uniqueRequested.size !== orderedIds.length) {
    throw new ActivityServiceError(
      "VALIDATION_ERROR",
      "Daftar urutan aktivitas tidak boleh mengandung ID duplikat."
    );
  }

  for (const id of orderedIds) {
    if (!existingIds.has(id)) {
      throw new ActivityServiceError(
        "VALIDATION_ERROR",
        "Semua ID aktivitas harus berasal dari modul yang sama."
      );
    }
  }

  for (let index = 0; index < orderedIds.length; index++) {
    const id = orderedIds[index];
    const { error } = await supabase
      .from("activities")
      .update({ sequence_number: index + 1 })
      .eq("id", id)
      .eq("module_id", ctx.moduleId)
      .eq("project_id", ctx.projectId);

    if (error) throw error;
  }

  return listActivitiesByModule(supabase, userId, ctx.moduleId);
}

export async function replaceActivityObjectives(
  supabase: SupabaseClient,
  userId: string,
  activityId: string,
  objectiveIds: string[]
): Promise<{ activity_id: string; objective_ids: string[] }> {
  const activity = await getOwnedActivityOrThrow(supabase, userId, activityId);

  const uniqueIds = Array.from(new Set(objectiveIds));

  if (uniqueIds.length > 0) {
    const projectObjectives = await listObjectivesByProject(
      supabase,
      userId,
      activity.project_id
    );
    const validIds = new Set(projectObjectives.map((obj) => obj.id));
    for (const id of uniqueIds) {
      if (!validIds.has(id)) {
        throw new ActivityServiceError(
          "VALIDATION_ERROR",
          "Semua TP yang dipetakan harus berasal dari proyek yang sama dengan aktivitas ini."
        );
      }
    }
  }

  const { error: deleteError } = await supabase
    .from("activity_objectives")
    .delete()
    .eq("activity_id", activity.id);

  if (deleteError) throw deleteError;

  for (const objectiveId of uniqueIds) {
    const { error: insertError } = await supabase
      .from("activity_objectives")
      .insert({
        activity_id: activity.id,
        learning_objective_id: objectiveId,
      });

    if (insertError) throw insertError;
  }

  return {
    activity_id: activity.id,
    objective_ids: uniqueIds,
  };
}
