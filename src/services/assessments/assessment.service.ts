import type { SupabaseClient } from "@supabase/supabase-js";
import type { ApiErrorCode } from "@/lib/api-response";
import type {
  AchievementCriterion,
  AssessmentType,
  CreateAssessmentInput,
  CreateAssessmentItemInput,
  ItemApprovalStatus,
  QuestionType,
  RubricCriterion,
  UpdateAssessmentInput,
  UpdateAssessmentItemInput,
  UpsertRubricInput,
} from "@/schemas/assessment";
import { listObjectivesByProject } from "@/services/curriculum/curriculum.service";
import { getProjectById } from "@/services/projects/project.service";

export class AssessmentServiceError extends Error {
  readonly code: ApiErrorCode;
  readonly details?: unknown;

  constructor(code: ApiErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = "AssessmentServiceError";
    this.code = code;
    this.details = details;
  }
}

export interface AssessmentRecord {
  id: string;
  project_id: string;
  module_id: string;
  title: string;
  assessment_type: AssessmentType;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface AssessmentItemRecord {
  id: string;
  assessment_id: string;
  question_type: QuestionType;
  question: string;
  options: string[] | null;
  answer_key: string;
  explanation: string;
  score: number;
  sequence_number: number;
  approval_status: ItemApprovalStatus;
  created_at: string;
  updated_at: string;
}

export interface AssessmentItemWithObjectives extends AssessmentItemRecord {
  objective_ids: string[];
}

export interface RubricRecord {
  id: string;
  assessment_id: string;
  title: string;
  criteria: RubricCriterion[];
  achievement_criteria: AchievementCriterion[] | null;
  created_at: string;
  updated_at: string;
}

export interface AssessmentFull extends AssessmentRecord {
  items: AssessmentItemWithObjectives[];
  rubric: RubricRecord | null;
  total_score: number;
}

export interface AssessmentListResult {
  assessments: AssessmentFull[];
  mapped_objective_ids: string[];
  unmapped_objective_ids: string[];
}

const ASSESSMENT_COLUMNS =
  "id, project_id, module_id, title, assessment_type, description, created_at, updated_at";
const ITEM_COLUMNS =
  "id, assessment_id, question_type, question, options, answer_key, explanation, score, sequence_number, approval_status, created_at, updated_at";
const RUBRIC_COLUMNS =
  "id, assessment_id, title, criteria, achievement_criteria, created_at, updated_at";

function toNullable(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function calculateAssessmentTotalScore(
  items: Array<Pick<AssessmentItemRecord, "score">>
): number {
  return items.reduce((sum, item) => sum + (Number(item.score) || 0), 0);
}

async function getOwnedModuleContext(
  supabase: SupabaseClient,
  userId: string,
  moduleId: string
): Promise<{ moduleId: string; projectId: string }> {
  const { data, error } = await supabase
    .from("modules")
    .select("id, project_id, deleted_at")
    .eq("id", moduleId)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) throw error;
  const mod = data as { id: string; project_id: string } | null;
  if (!mod) {
    throw new AssessmentServiceError("NOT_FOUND", "Modul ajar tidak ditemukan.");
  }

  const project = await getProjectById(supabase, userId, mod.project_id);
  if (!project) {
    throw new AssessmentServiceError("NOT_FOUND", "Modul ajar tidak ditemukan.");
  }

  return { moduleId: mod.id, projectId: project.id };
}

async function getOwnedAssessmentOrThrow(
  supabase: SupabaseClient,
  userId: string,
  assessmentId: string
): Promise<AssessmentRecord> {
  const { data, error } = await supabase
    .from("assessments")
    .select(ASSESSMENT_COLUMNS)
    .eq("id", assessmentId)
    .maybeSingle();

  if (error) throw error;
  const assessment = data as AssessmentRecord | null;
  if (!assessment) {
    throw new AssessmentServiceError("NOT_FOUND", "Asesmen tidak ditemukan.");
  }

  const project = await getProjectById(supabase, userId, assessment.project_id);
  if (!project) {
    throw new AssessmentServiceError("NOT_FOUND", "Asesmen tidak ditemukan.");
  }

  return assessment;
}

async function getOwnedItemOrThrow(
  supabase: SupabaseClient,
  userId: string,
  itemId: string
): Promise<{ item: AssessmentItemRecord; assessment: AssessmentRecord }> {
  const { data, error } = await supabase
    .from("assessment_items")
    .select(ITEM_COLUMNS)
    .eq("id", itemId)
    .maybeSingle();

  if (error) throw error;
  const item = data as AssessmentItemRecord | null;
  if (!item) {
    throw new AssessmentServiceError("NOT_FOUND", "Butir soal tidak ditemukan.");
  }

  const assessment = await getOwnedAssessmentOrThrow(
    supabase,
    userId,
    item.assessment_id
  );

  return {
    item: { ...item, score: Number(item.score) },
    assessment,
  };
}

async function loadItemObjectiveIds(
  supabase: SupabaseClient,
  itemId: string
): Promise<string[]> {
  const { data, error } = await supabase
    .from("assessment_objectives")
    .select("assessment_item_id, learning_objective_id")
    .eq("assessment_item_id", itemId);

  if (error) throw error;
  return (
    (data ?? []) as Array<{
      assessment_item_id: string;
      learning_objective_id: string;
    }>
  ).map((row) => row.learning_objective_id);
}

export async function listAssessmentsByModule(
  supabase: SupabaseClient,
  userId: string,
  moduleId: string
): Promise<AssessmentListResult> {
  const ctx = await getOwnedModuleContext(supabase, userId, moduleId);

  const [{ data, error }, projectObjectives] = await Promise.all([
    supabase
      .from("assessments")
      .select(ASSESSMENT_COLUMNS)
      .eq("module_id", ctx.moduleId)
      .eq("project_id", ctx.projectId)
      .order("created_at", { ascending: false }),
    listObjectivesByProject(supabase, userId, ctx.projectId).catch(() => []),
  ]);

  if (error) throw error;
  const rows = (data ?? []) as AssessmentRecord[];

  const mappedSet = new Set<string>();
  const assessments: AssessmentFull[] = [];

  for (const row of rows) {
    const [{ data: itemsData, error: itemsError }, { data: rubricData, error: rubricError }] =
      await Promise.all([
        supabase
          .from("assessment_items")
          .select(ITEM_COLUMNS)
          .eq("assessment_id", row.id)
          .order("sequence_number", { ascending: true }),
        supabase
          .from("rubrics")
          .select(RUBRIC_COLUMNS)
          .eq("assessment_id", row.id)
          .maybeSingle(),
      ]);

    if (itemsError) throw itemsError;
    if (rubricError) throw rubricError;

    const rawItems = (itemsData ?? []) as AssessmentItemRecord[];
    const items: AssessmentItemWithObjectives[] = [];

    for (const item of rawItems) {
      const objectiveIds = await loadItemObjectiveIds(supabase, item.id);
      for (const objId of objectiveIds) {
        mappedSet.add(objId);
      }
      items.push({
        ...item,
        score: Number(item.score),
        objective_ids: objectiveIds,
      });
    }

    assessments.push({
      ...row,
      items,
      rubric: (rubricData as RubricRecord | null) ?? null,
      total_score: calculateAssessmentTotalScore(items),
    });
  }

  const mappedObjectiveIds = Array.from(mappedSet);
  const unmappedObjectiveIds = projectObjectives
    .map((o) => o.id)
    .filter((id) => !mappedSet.has(id));

  return {
    assessments,
    mapped_objective_ids: mappedObjectiveIds,
    unmapped_objective_ids: unmappedObjectiveIds,
  };
}

export async function createAssessment(
  supabase: SupabaseClient,
  userId: string,
  moduleId: string,
  input: CreateAssessmentInput
): Promise<AssessmentFull> {
  const ctx = await getOwnedModuleContext(supabase, userId, moduleId);

  const { data, error } = await supabase
    .from("assessments")
    .insert({
      project_id: ctx.projectId,
      module_id: ctx.moduleId,
      title: input.title.trim(),
      assessment_type: input.assessment_type,
      description: toNullable(input.description),
    })
    .select(ASSESSMENT_COLUMNS)
    .single();

  if (error) throw error;

  return {
    ...(data as AssessmentRecord),
    items: [],
    rubric: null,
    total_score: 0,
  };
}

export async function updateAssessment(
  supabase: SupabaseClient,
  userId: string,
  assessmentId: string,
  input: UpdateAssessmentInput
): Promise<AssessmentRecord> {
  const existing = await getOwnedAssessmentOrThrow(
    supabase,
    userId,
    assessmentId
  );

  const patch: Record<string, unknown> = {};
  if (input.title !== undefined) patch.title = input.title.trim();
  if (input.assessment_type !== undefined)
    patch.assessment_type = input.assessment_type;
  if (input.description !== undefined)
    patch.description = toNullable(input.description);

  const { data, error } = await supabase
    .from("assessments")
    .update(patch)
    .eq("id", existing.id)
    .eq("project_id", existing.project_id)
    .select(ASSESSMENT_COLUMNS)
    .single();

  if (error) throw error;
  return data as AssessmentRecord;
}

export async function deleteAssessment(
  supabase: SupabaseClient,
  userId: string,
  assessmentId: string
): Promise<{ id: string }> {
  const existing = await getOwnedAssessmentOrThrow(
    supabase,
    userId,
    assessmentId
  );

  const { error } = await supabase
    .from("assessments")
    .delete()
    .eq("id", existing.id)
    .eq("project_id", existing.project_id);

  if (error) throw error;
  return { id: existing.id };
}

export async function createAssessmentItem(
  supabase: SupabaseClient,
  userId: string,
  assessmentId: string,
  input: CreateAssessmentItemInput
): Promise<AssessmentItemWithObjectives> {
  const assessment = await getOwnedAssessmentOrThrow(
    supabase,
    userId,
    assessmentId
  );

  const { data: existingData, error: existingError } = await supabase
    .from("assessment_items")
    .select("sequence_number")
    .eq("assessment_id", assessment.id);

  if (existingError) throw existingError;
  const maxSeq = (
    (existingData ?? []) as Array<{ sequence_number: number }>
  ).reduce((max, row) => Math.max(max, row.sequence_number), 0);

  const { data, error } = await supabase
    .from("assessment_items")
    .insert({
      assessment_id: assessment.id,
      question_type: input.question_type,
      question: input.question.trim(),
      options: input.question_type === "multiple_choice" ? input.options ?? [] : null,
      answer_key: input.answer_key.trim(),
      explanation: input.explanation.trim(),
      score: input.score,
      sequence_number: maxSeq + 1,
      approval_status: input.approval_status ?? "draft",
    })
    .select(ITEM_COLUMNS)
    .single();

  if (error) throw error;
  const created = data as AssessmentItemRecord;

  return {
    ...created,
    score: Number(created.score),
    objective_ids: [],
  };
}

export async function updateAssessmentItem(
  supabase: SupabaseClient,
  userId: string,
  itemId: string,
  input: UpdateAssessmentItemInput
): Promise<AssessmentItemWithObjectives> {
  const { item } = await getOwnedItemOrThrow(supabase, userId, itemId);

  const nextType = input.question_type ?? item.question_type;
  const nextOptions =
    input.options !== undefined ? input.options : item.options;

  if (
    nextType === "multiple_choice" &&
    (!Array.isArray(nextOptions) || nextOptions.length < 2)
  ) {
    throw new AssessmentServiceError(
      "VALIDATION_ERROR",
      "Soal pilihan ganda wajib memiliki minimal 2 opsi jawaban."
    );
  }

  const patch: Record<string, unknown> = {};
  if (input.question_type !== undefined)
    patch.question_type = input.question_type;
  if (input.question !== undefined) patch.question = input.question.trim();
  if (input.options !== undefined) {
    patch.options = nextType === "multiple_choice" ? input.options : null;
  } else if (input.question_type !== undefined && nextType !== "multiple_choice") {
    patch.options = null;
  }
  if (input.answer_key !== undefined)
    patch.answer_key = input.answer_key.trim();
  if (input.explanation !== undefined)
    patch.explanation = input.explanation.trim();
  if (input.score !== undefined) patch.score = input.score;
  if (input.approval_status !== undefined)
    patch.approval_status = input.approval_status;

  const { data, error } = await supabase
    .from("assessment_items")
    .update(patch)
    .eq("id", item.id)
    .eq("assessment_id", item.assessment_id)
    .select(ITEM_COLUMNS)
    .single();

  if (error) throw error;
  const updated = data as AssessmentItemRecord;
  const objectiveIds = await loadItemObjectiveIds(supabase, item.id);

  return {
    ...updated,
    score: Number(updated.score),
    objective_ids: objectiveIds,
  };
}

export async function deleteAssessmentItem(
  supabase: SupabaseClient,
  userId: string,
  itemId: string
): Promise<{ id: string }> {
  const { item } = await getOwnedItemOrThrow(supabase, userId, itemId);

  const { error } = await supabase
    .from("assessment_items")
    .delete()
    .eq("id", item.id)
    .eq("assessment_id", item.assessment_id);

  if (error) throw error;
  return { id: item.id };
}

export async function replaceItemObjectives(
  supabase: SupabaseClient,
  userId: string,
  itemId: string,
  objectiveIds: string[]
): Promise<{ assessment_item_id: string; objective_ids: string[] }> {
  const { item, assessment } = await getOwnedItemOrThrow(
    supabase,
    userId,
    itemId
  );

  const uniqueIds = Array.from(new Set(objectiveIds));

  if (uniqueIds.length > 0) {
    const projectObjectives = await listObjectivesByProject(
      supabase,
      userId,
      assessment.project_id
    );
    const validIds = new Set(projectObjectives.map((o) => o.id));
    for (const id of uniqueIds) {
      if (!validIds.has(id)) {
        throw new AssessmentServiceError(
          "VALIDATION_ERROR",
          "Semua TP yang dipetakan harus berasal dari proyek yang sama dengan asesmen ini."
        );
      }
    }
  }

  const { error: deleteError } = await supabase
    .from("assessment_objectives")
    .delete()
    .eq("assessment_item_id", item.id);
  if (deleteError) throw deleteError;

  for (const objectiveId of uniqueIds) {
    const { error: insertError } = await supabase
      .from("assessment_objectives")
      .insert({
        assessment_item_id: item.id,
        learning_objective_id: objectiveId,
      });
    if (insertError) throw insertError;
  }

  return {
    assessment_item_id: item.id,
    objective_ids: uniqueIds,
  };
}

export async function upsertAssessmentRubric(
  supabase: SupabaseClient,
  userId: string,
  assessmentId: string,
  input: UpsertRubricInput
): Promise<RubricRecord> {
  const assessment = await getOwnedAssessmentOrThrow(
    supabase,
    userId,
    assessmentId
  );

  const { data: existingData, error: existingError } = await supabase
    .from("rubrics")
    .select("id")
    .eq("assessment_id", assessment.id)
    .maybeSingle();

  if (existingError) throw existingError;

  if (existingData) {
    const { data, error } = await supabase
      .from("rubrics")
      .update({
        title: input.title.trim(),
        criteria: input.criteria,
        achievement_criteria: input.achievement_criteria ?? null,
      })
      .eq("assessment_id", assessment.id)
      .select(RUBRIC_COLUMNS)
      .single();

    if (error) throw error;
    return data as RubricRecord;
  }

  const { data, error } = await supabase
    .from("rubrics")
    .insert({
      assessment_id: assessment.id,
      title: input.title.trim(),
      criteria: input.criteria,
      achievement_criteria: input.achievement_criteria ?? null,
    })
    .select(RUBRIC_COLUMNS)
    .single();

  if (error) throw error;
  return data as RubricRecord;
}
