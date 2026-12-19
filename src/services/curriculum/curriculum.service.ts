import type { SupabaseClient } from "@supabase/supabase-js";
import type { ApiErrorCode } from "@/lib/api-response";
import type {
  ApprovalStatus,
  CreateCurriculumVersionInput,
  CreateObjectiveInput,
  CreateOutcomeInput,
  CreatePathwayInput,
  CreateReferenceInput,
  ReferenceType,
  UpdateObjectiveInput,
  UpdateOutcomeInput,
  UpdateReferenceInput,
} from "@/schemas/curriculum";
import { getProjectById } from "@/services/projects/project.service";

export class CurriculumServiceError extends Error {
  readonly code: ApiErrorCode;

  constructor(code: ApiErrorCode, message: string) {
    super(message);
    this.name = "CurriculumServiceError";
    this.code = code;
  }
}

export interface CurriculumVersionRecord {
  id: string;
  name: string;
  version: string;
  effective_year: number | null;
  source_name: string;
  source_url: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface LearningOutcomeRecord {
  id: string;
  curriculum_version_id: string;
  subject: string;
  phase: "D" | "E" | "F";
  element: string | null;
  description: string;
  source_reference: string | null;
  created_at: string;
  updated_at: string;
}

export interface CurriculumReferenceRecord {
  id: string;
  curriculum_version_id: string;
  title: string;
  reference_type: ReferenceType;
  source_name: string;
  source_url: string | null;
  page_or_section: string | null;
  note: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface LearningObjectiveRecord {
  id: string;
  project_id: string;
  learning_outcome_id: string;
  code: string;
  description: string;
  sequence_number: number;
  approval_status: ApprovalStatus;
  created_at: string;
  updated_at: string;
}

export interface LearningPathwayItemRecord {
  id: string;
  pathway_id: string;
  learning_objective_id: string;
  sequence_number: number;
  created_at: string;
}

export interface LearningPathwayRecord {
  id: string;
  project_id: string;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
  items: LearningPathwayItemRecord[];
}

function toNullable(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function getPgErrorCode(error: unknown): string {
  if (!error || typeof error !== "object") return "";
  return "code" in error ? String(error.code) : "";
}

function isMissingRelation(error: unknown): boolean {
  const code = getPgErrorCode(error);
  return code === "42P01" || code === "PGRST205";
}

// ============================================================================
// Curriculum Versions
// ============================================================================

export async function listCurriculumVersions(
  supabase: SupabaseClient,
  userId: string
): Promise<CurriculumVersionRecord[]> {
  const { data, error } = await supabase
    .from("curriculum_versions")
    .select(
      "id, name, version, effective_year, source_name, source_url, created_by, created_at, updated_at"
    )
    .order("created_at", { ascending: false });

  if (error) throw error;

  const visible = ((data ?? []) as CurriculumVersionRecord[]).filter(
    (row) => row.created_by === null || row.created_by === userId
  );

  // Tampilkan data resmi terlebih dahulu, lalu milik pengguna
  return visible.sort((a, b) => {
    if (a.created_by === null && b.created_by !== null) return -1;
    if (a.created_by !== null && b.created_by === null) return 1;
    return b.created_at.localeCompare(a.created_at);
  });
}

export async function getCurriculumVersionById(
  supabase: SupabaseClient,
  userId: string,
  versionId: string
): Promise<CurriculumVersionRecord | null> {
  const { data, error } = await supabase
    .from("curriculum_versions")
    .select(
      "id, name, version, effective_year, source_name, source_url, created_by, created_at, updated_at"
    )
    .eq("id", versionId)
    .maybeSingle();

  if (error) throw error;

  const row = data as CurriculumVersionRecord | null;
  if (!row) return null;
  if (row.created_by !== null && row.created_by !== userId) {
    return null;
  }
  return row;
}

export async function createCurriculumVersion(
  supabase: SupabaseClient,
  userId: string,
  input: CreateCurriculumVersionInput
): Promise<CurriculumVersionRecord> {
  const { data, error } = await supabase
    .from("curriculum_versions")
    .insert({
      name: input.name.trim(),
      version: input.version.trim(),
      effective_year: input.effective_year ?? null,
      source_name: input.source_name.trim(),
      source_url: toNullable(input.source_url),
      created_by: userId,
    })
    .select(
      "id, name, version, effective_year, source_name, source_url, created_by, created_at, updated_at"
    )
    .single();

  if (error) throw error;
  return data as CurriculumVersionRecord;
}

// ============================================================================
// Learning Outcomes (CP)
// ============================================================================

export async function listOutcomesByVersion(
  supabase: SupabaseClient,
  userId: string,
  versionId: string,
  options?: { phase?: "E" | "F"; includeNonMvpPhases?: boolean }
): Promise<LearningOutcomeRecord[]> {
  const version = await getCurriculumVersionById(supabase, userId, versionId);
  if (!version) {
    throw new CurriculumServiceError(
      "NOT_FOUND",
      "Versi kurikulum tidak ditemukan."
    );
  }

  let builder = supabase
    .from("learning_outcomes")
    .select(
      "id, curriculum_version_id, subject, phase, element, description, source_reference, created_at, updated_at"
    )
    .eq("curriculum_version_id", versionId)
    .order("phase", { ascending: true });

  if (options?.phase) {
    builder = builder.eq("phase", options.phase);
  }

  const { data, error } = await builder;
  if (error) throw error;

  const rows = (data ?? []) as LearningOutcomeRecord[];
  if (options?.includeNonMvpPhases) {
    return rows;
  }
  // MVP hanya menampilkan Fase E & F (Fase D non-MVP disembunyikan sesuai INFORMATIKA-CP.md)
  return rows.filter((row) => row.phase === "E" || row.phase === "F");
}

export async function createOutcome(
  supabase: SupabaseClient,
  userId: string,
  versionId: string,
  input: CreateOutcomeInput
): Promise<LearningOutcomeRecord> {
  const version = await getCurriculumVersionById(supabase, userId, versionId);
  if (!version) {
    throw new CurriculumServiceError(
      "NOT_FOUND",
      "Versi kurikulum tidak ditemukan."
    );
  }
  if (version.created_by === null) {
    throw new CurriculumServiceError(
      "FORBIDDEN",
      "Data kurikulum resmi bersifat hanya-baca dan tidak dapat diubah dari aplikasi."
    );
  }
  if (version.created_by !== userId) {
    throw new CurriculumServiceError(
      "NOT_FOUND",
      "Versi kurikulum tidak ditemukan."
    );
  }

  const { data, error } = await supabase
    .from("learning_outcomes")
    .insert({
      curriculum_version_id: versionId,
      subject: input.subject.trim(),
      phase: input.phase,
      element: toNullable(input.element),
      description: input.description.trim(),
      source_reference: toNullable(input.source_reference),
    })
    .select(
      "id, curriculum_version_id, subject, phase, element, description, source_reference, created_at, updated_at"
    )
    .single();

  if (error) throw error;
  return data as LearningOutcomeRecord;
}

async function getOutcomeWithVersionOwner(
  supabase: SupabaseClient,
  userId: string,
  outcomeId: string
): Promise<{
  outcome: LearningOutcomeRecord;
  version: CurriculumVersionRecord;
}> {
  const { data: outcomeData, error } = await supabase
    .from("learning_outcomes")
    .select(
      "id, curriculum_version_id, subject, phase, element, description, source_reference, created_at, updated_at"
    )
    .eq("id", outcomeId)
    .maybeSingle();

  if (error) throw error;
  const outcome = outcomeData as LearningOutcomeRecord | null;
  if (!outcome) {
    throw new CurriculumServiceError(
      "NOT_FOUND",
      "Capaian Pembelajaran (CP) tidak ditemukan."
    );
  }

  const version = await getCurriculumVersionById(
    supabase,
    userId,
    outcome.curriculum_version_id
  );
  if (!version) {
    throw new CurriculumServiceError(
      "NOT_FOUND",
      "Capaian Pembelajaran (CP) tidak ditemukan."
    );
  }

  return { outcome, version };
}

export async function updateOutcome(
  supabase: SupabaseClient,
  userId: string,
  outcomeId: string,
  input: UpdateOutcomeInput
): Promise<LearningOutcomeRecord> {
  const { version } = await getOutcomeWithVersionOwner(
    supabase,
    userId,
    outcomeId
  );

  if (version.created_by === null) {
    throw new CurriculumServiceError(
      "FORBIDDEN",
      "CP dari dokumen kurikulum resmi tidak dapat diubah."
    );
  }
  if (version.created_by !== userId) {
    throw new CurriculumServiceError(
      "NOT_FOUND",
      "Capaian Pembelajaran (CP) tidak ditemukan."
    );
  }

  const patch: Record<string, unknown> = {};
  if (input.subject !== undefined) patch.subject = input.subject.trim();
  if (input.phase !== undefined) patch.phase = input.phase;
  if (input.element !== undefined) patch.element = toNullable(input.element);
  if (input.description !== undefined)
    patch.description = input.description.trim();
  if (input.source_reference !== undefined)
    patch.source_reference = toNullable(input.source_reference);

  const { data, error } = await supabase
    .from("learning_outcomes")
    .update(patch)
    .eq("id", outcomeId)
    .select(
      "id, curriculum_version_id, subject, phase, element, description, source_reference, created_at, updated_at"
    )
    .single();

  if (error) throw error;
  return data as LearningOutcomeRecord;
}

export async function deleteOutcome(
  supabase: SupabaseClient,
  userId: string,
  outcomeId: string
): Promise<{ id: string }> {
  const { version } = await getOutcomeWithVersionOwner(
    supabase,
    userId,
    outcomeId
  );

  if (version.created_by === null) {
    throw new CurriculumServiceError(
      "FORBIDDEN",
      "CP dari dokumen kurikulum resmi tidak dapat dihapus."
    );
  }
  if (version.created_by !== userId) {
    throw new CurriculumServiceError(
      "NOT_FOUND",
      "Capaian Pembelajaran (CP) tidak ditemukan."
    );
  }

  const { count, error: countError } = await supabase
    .from("learning_objectives")
    .select("id", { count: "exact", head: true })
    .eq("learning_outcome_id", outcomeId);

  if (countError && !isMissingRelation(countError)) {
    throw countError;
  }

  if ((count ?? 0) > 0) {
    throw new CurriculumServiceError(
      "CONFLICT",
      "CP ini masih digunakan oleh satu atau lebih Tujuan Pembelajaran (TP). Hapus atau alihkan TP terkait terlebih dahulu."
    );
  }

  const { error } = await supabase
    .from("learning_outcomes")
    .delete()
    .eq("id", outcomeId);

  if (error) {
    if (getPgErrorCode(error) === "23503") {
      throw new CurriculumServiceError(
        "CONFLICT",
        "CP ini masih digunakan oleh Tujuan Pembelajaran (TP)."
      );
    }
    throw error;
  }

  return { id: outcomeId };
}

// ============================================================================
// Curriculum References (P3-T7 / D4)
// ============================================================================

export async function listReferencesByVersion(
  supabase: SupabaseClient,
  userId: string,
  versionId: string
): Promise<CurriculumReferenceRecord[]> {
  const version = await getCurriculumVersionById(supabase, userId, versionId);
  if (!version) {
    throw new CurriculumServiceError(
      "NOT_FOUND",
      "Versi kurikulum tidak ditemukan."
    );
  }

  const { data, error } = await supabase
    .from("curriculum_references")
    .select(
      "id, curriculum_version_id, title, reference_type, source_name, source_url, page_or_section, note, created_by, created_at, updated_at"
    )
    .eq("curriculum_version_id", versionId)
    .order("created_at", { ascending: false });

  if (error) throw error;

  return ((data ?? []) as CurriculumReferenceRecord[]).filter(
    (row) => row.created_by === null || row.created_by === userId
  );
}

export async function createReference(
  supabase: SupabaseClient,
  userId: string,
  versionId: string,
  input: CreateReferenceInput
): Promise<CurriculumReferenceRecord> {
  const version = await getCurriculumVersionById(supabase, userId, versionId);
  if (!version) {
    throw new CurriculumServiceError(
      "NOT_FOUND",
      "Versi kurikulum tidak ditemukan."
    );
  }

  const { data, error } = await supabase
    .from("curriculum_references")
    .insert({
      curriculum_version_id: versionId,
      title: input.title.trim(),
      reference_type: input.reference_type,
      source_name: input.source_name.trim(),
      source_url: toNullable(input.source_url),
      page_or_section: toNullable(input.page_or_section),
      note: toNullable(input.note),
      created_by: userId,
    })
    .select(
      "id, curriculum_version_id, title, reference_type, source_name, source_url, page_or_section, note, created_by, created_at, updated_at"
    )
    .single();

  if (error) throw error;
  return data as CurriculumReferenceRecord;
}

export async function updateReference(
  supabase: SupabaseClient,
  userId: string,
  referenceId: string,
  input: UpdateReferenceInput
): Promise<CurriculumReferenceRecord> {
  const { data: existingData, error: fetchError } = await supabase
    .from("curriculum_references")
    .select(
      "id, curriculum_version_id, title, reference_type, source_name, source_url, page_or_section, note, created_by, created_at, updated_at"
    )
    .eq("id", referenceId)
    .maybeSingle();

  if (fetchError) throw fetchError;
  const existing = existingData as CurriculumReferenceRecord | null;
  if (!existing) {
    throw new CurriculumServiceError("NOT_FOUND", "Referensi tidak ditemukan.");
  }
  if (existing.created_by === null) {
    throw new CurriculumServiceError(
      "FORBIDDEN",
      "Referensi resmi bersifat hanya-baca dan tidak dapat diubah."
    );
  }
  if (existing.created_by !== userId) {
    throw new CurriculumServiceError("NOT_FOUND", "Referensi tidak ditemukan.");
  }

  const patch: Record<string, unknown> = {};
  if (input.title !== undefined) patch.title = input.title.trim();
  if (input.reference_type !== undefined)
    patch.reference_type = input.reference_type;
  if (input.source_name !== undefined)
    patch.source_name = input.source_name.trim();
  if (input.source_url !== undefined)
    patch.source_url = toNullable(input.source_url);
  if (input.page_or_section !== undefined)
    patch.page_or_section = toNullable(input.page_or_section);
  if (input.note !== undefined) patch.note = toNullable(input.note);

  const { data, error } = await supabase
    .from("curriculum_references")
    .update(patch)
    .eq("id", referenceId)
    .eq("created_by", userId)
    .select(
      "id, curriculum_version_id, title, reference_type, source_name, source_url, page_or_section, note, created_by, created_at, updated_at"
    )
    .single();

  if (error) throw error;
  return data as CurriculumReferenceRecord;
}

export async function deleteReference(
  supabase: SupabaseClient,
  userId: string,
  referenceId: string
): Promise<{ id: string }> {
  const { data: existingData, error: fetchError } = await supabase
    .from("curriculum_references")
    .select("id, created_by")
    .eq("id", referenceId)
    .maybeSingle();

  if (fetchError) throw fetchError;
  const existing = existingData as { id: string; created_by: string | null } | null;
  if (!existing) {
    throw new CurriculumServiceError("NOT_FOUND", "Referensi tidak ditemukan.");
  }
  if (existing.created_by === null) {
    throw new CurriculumServiceError(
      "FORBIDDEN",
      "Referensi resmi bersifat hanya-baca dan tidak dapat dihapus."
    );
  }
  if (existing.created_by !== userId) {
    throw new CurriculumServiceError("NOT_FOUND", "Referensi tidak ditemukan.");
  }

  const { error } = await supabase
    .from("curriculum_references")
    .delete()
    .eq("id", referenceId)
    .eq("created_by", userId);

  if (error) throw error;
  return { id: referenceId };
}

// ============================================================================
// Learning Objectives (TP — P3-T5 / P3-T6)
// ============================================================================

export async function listObjectivesByProject(
  supabase: SupabaseClient,
  userId: string,
  projectId: string
): Promise<LearningObjectiveRecord[]> {
  const project = await getProjectById(supabase, userId, projectId);
  if (!project) {
    throw new CurriculumServiceError("NOT_FOUND", "Proyek tidak ditemukan.");
  }

  const { data, error } = await supabase
    .from("learning_objectives")
    .select(
      "id, project_id, learning_outcome_id, code, description, sequence_number, approval_status, created_at, updated_at"
    )
    .eq("project_id", projectId)
    .order("sequence_number", { ascending: true });

  if (error) throw error;
  return (data ?? []) as LearningObjectiveRecord[];
}

export async function createObjective(
  supabase: SupabaseClient,
  userId: string,
  projectId: string,
  input: CreateObjectiveInput
): Promise<LearningObjectiveRecord> {
  const project = await getProjectById(supabase, userId, projectId);
  if (!project) {
    throw new CurriculumServiceError("NOT_FOUND", "Proyek tidak ditemukan.");
  }

  // Pastikan CP acuan ada dan boleh dibaca oleh user ini
  await getOutcomeWithVersionOwner(supabase, userId, input.learning_outcome_id);

  const existing = await listObjectivesByProject(supabase, userId, projectId);
  const maxSeq = existing.reduce(
    (max, item) => Math.max(max, item.sequence_number),
    0
  );

  const { data, error } = await supabase
    .from("learning_objectives")
    .insert({
      project_id: projectId,
      learning_outcome_id: input.learning_outcome_id,
      code: input.code.trim(),
      description: input.description.trim(),
      sequence_number: maxSeq + 1,
      approval_status: "draft",
    })
    .select(
      "id, project_id, learning_outcome_id, code, description, sequence_number, approval_status, created_at, updated_at"
    )
    .single();

  if (error) {
    if (getPgErrorCode(error) === "23505") {
      throw new CurriculumServiceError(
        "CONFLICT",
        `Kode TP "${input.code.trim()}" sudah digunakan di proyek ini. Gunakan kode lain.`
      );
    }
    throw error;
  }

  return data as LearningObjectiveRecord;
}

async function getOwnedObjective(
  supabase: SupabaseClient,
  userId: string,
  objectiveId: string
): Promise<LearningObjectiveRecord> {
  const { data, error } = await supabase
    .from("learning_objectives")
    .select(
      "id, project_id, learning_outcome_id, code, description, sequence_number, approval_status, created_at, updated_at"
    )
    .eq("id", objectiveId)
    .maybeSingle();

  if (error) throw error;
  const objective = data as LearningObjectiveRecord | null;
  if (!objective) {
    throw new CurriculumServiceError(
      "NOT_FOUND",
      "Tujuan Pembelajaran (TP) tidak ditemukan."
    );
  }

  const project = await getProjectById(supabase, userId, objective.project_id);
  if (!project) {
    throw new CurriculumServiceError(
      "NOT_FOUND",
      "Tujuan Pembelajaran (TP) tidak ditemukan."
    );
  }

  return objective;
}

export async function updateObjective(
  supabase: SupabaseClient,
  userId: string,
  objectiveId: string,
  input: UpdateObjectiveInput,
  options?: { actor?: "user" | "ai" }
): Promise<LearningObjectiveRecord> {
  const existing = await getOwnedObjective(supabase, userId, objectiveId);

  if (
    existing.approval_status === "approved" &&
    input.description !== undefined &&
    input.description.trim() !== existing.description &&
    options?.actor === "ai"
  ) {
    throw new CurriculumServiceError(
      "FORBIDDEN",
      "TP yang sudah disetujui tidak boleh diubah secara otomatis oleh AI."
    );
  }

  if (input.learning_outcome_id !== undefined) {
    await getOutcomeWithVersionOwner(
      supabase,
      userId,
      input.learning_outcome_id
    );
  }

  const patch: Record<string, unknown> = {};
  if (input.learning_outcome_id !== undefined)
    patch.learning_outcome_id = input.learning_outcome_id;
  if (input.code !== undefined) patch.code = input.code.trim();
  if (input.description !== undefined)
    patch.description = input.description.trim();
  if (input.approval_status !== undefined)
    patch.approval_status = input.approval_status;

  const { data, error } = await supabase
    .from("learning_objectives")
    .update(patch)
    .eq("id", objectiveId)
    .eq("project_id", existing.project_id)
    .select(
      "id, project_id, learning_outcome_id, code, description, sequence_number, approval_status, created_at, updated_at"
    )
    .single();

  if (error) {
    if (getPgErrorCode(error) === "23505") {
      throw new CurriculumServiceError(
        "CONFLICT",
        `Kode TP "${input.code?.trim()}" sudah digunakan di proyek ini.`
      );
    }
    throw error;
  }

  return data as LearningObjectiveRecord;
}

async function countObjectiveLinks(
  supabase: SupabaseClient,
  table: "activity_objectives" | "assessment_objectives",
  objectiveId: string
): Promise<number> {
  const { count, error } = await supabase
    .from(table)
    .select("id", { count: "exact", head: true })
    .eq("learning_objective_id", objectiveId);

  if (error) {
    if (isMissingRelation(error)) return 0;
    throw error;
  }
  return count ?? 0;
}

export async function deleteObjective(
  supabase: SupabaseClient,
  userId: string,
  objectiveId: string,
  options?: { force?: boolean }
): Promise<{ id: string }> {
  const existing = await getOwnedObjective(supabase, userId, objectiveId);

  if (!options?.force) {
    const [activityCount, assessmentCount] = await Promise.all([
      countObjectiveLinks(supabase, "activity_objectives", objectiveId),
      countObjectiveLinks(supabase, "assessment_objectives", objectiveId),
    ]);

    if (activityCount > 0 || assessmentCount > 0) {
      throw new CurriculumServiceError(
        "CONFLICT",
        `TP "${existing.code}" masih terhubung dengan ${activityCount} aktivitas dan ${assessmentCount} soal asesmen. Gunakan ?force=true untuk tetap menghapus.`
      );
    }
  }

  const { error } = await supabase
    .from("learning_objectives")
    .delete()
    .eq("id", objectiveId)
    .eq("project_id", existing.project_id);

  if (error) throw error;
  return { id: objectiveId };
}

export async function reorderObjectives(
  supabase: SupabaseClient,
  userId: string,
  projectId: string,
  orderedIds: string[]
): Promise<LearningObjectiveRecord[]> {
  const existing = await listObjectivesByProject(supabase, userId, projectId);
  const existingIdSet = new Set(existing.map((item) => item.id));
  const uniqueRequested = new Set(orderedIds);

  if (uniqueRequested.size !== orderedIds.length) {
    throw new CurriculumServiceError(
      "VALIDATION_ERROR",
      "Daftar urutan TP tidak boleh mengandung ID duplikat."
    );
  }

  for (const id of orderedIds) {
    if (!existingIdSet.has(id)) {
      throw new CurriculumServiceError(
        "VALIDATION_ERROR",
        "Semua ID TP harus berasal dari proyek yang sama."
      );
    }
  }

  for (let index = 0; index < orderedIds.length; index++) {
    const id = orderedIds[index];
    const { error } = await supabase
      .from("learning_objectives")
      .update({ sequence_number: index + 1 })
      .eq("id", id)
      .eq("project_id", projectId);

    if (error) throw error;
  }

  return listObjectivesByProject(supabase, userId, projectId);
}

// ============================================================================
// Learning Pathways (ATP — P3-T8 / D3)
// ============================================================================

export async function listPathwaysByProject(
  supabase: SupabaseClient,
  userId: string,
  projectId: string
): Promise<LearningPathwayRecord[]> {
  const project = await getProjectById(supabase, userId, projectId);
  if (!project) {
    throw new CurriculumServiceError("NOT_FOUND", "Proyek tidak ditemukan.");
  }

  const { data: pathwaysData, error: pathwaysError } = await supabase
    .from("learning_pathways")
    .select("id, project_id, name, description, created_at, updated_at")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });

  if (pathwaysError) throw pathwaysError;
  const pathways = (pathwaysData ?? []) as Array<
    Omit<LearningPathwayRecord, "items">
  >;

  const results: LearningPathwayRecord[] = [];
  for (const pathway of pathways) {
    const { data: itemsData, error: itemsError } = await supabase
      .from("learning_pathway_items")
      .select("id, pathway_id, learning_objective_id, sequence_number, created_at")
      .eq("pathway_id", pathway.id)
      .order("sequence_number", { ascending: true });

    if (itemsError) throw itemsError;
    results.push({
      ...pathway,
      items: (itemsData ?? []) as LearningPathwayItemRecord[],
    });
  }

  return results;
}

export async function createPathway(
  supabase: SupabaseClient,
  userId: string,
  projectId: string,
  input: CreatePathwayInput
): Promise<LearningPathwayRecord> {
  const project = await getProjectById(supabase, userId, projectId);
  if (!project) {
    throw new CurriculumServiceError("NOT_FOUND", "Proyek tidak ditemukan.");
  }

  const { data, error } = await supabase
    .from("learning_pathways")
    .insert({
      project_id: projectId,
      name: input.name.trim(),
      description: toNullable(input.description),
    })
    .select("id, project_id, name, description, created_at, updated_at")
    .single();

  if (error) throw error;

  return {
    ...(data as Omit<LearningPathwayRecord, "items">),
    items: [],
  };
}

export async function replacePathwayItems(
  supabase: SupabaseClient,
  userId: string,
  pathwayId: string,
  orderedObjectiveIds: string[]
): Promise<LearningPathwayItemRecord[]> {
  const { data: pathwayData, error: pathwayError } = await supabase
    .from("learning_pathways")
    .select("id, project_id")
    .eq("id", pathwayId)
    .maybeSingle();

  if (pathwayError) throw pathwayError;
  const pathway = pathwayData as { id: string; project_id: string } | null;
  if (!pathway) {
    throw new CurriculumServiceError("NOT_FOUND", "ATP tidak ditemukan.");
  }

  const project = await getProjectById(supabase, userId, pathway.project_id);
  if (!project) {
    throw new CurriculumServiceError("NOT_FOUND", "ATP tidak ditemukan.");
  }

  const uniqueIds = new Set(orderedObjectiveIds);
  if (uniqueIds.size !== orderedObjectiveIds.length) {
    throw new CurriculumServiceError(
      "VALIDATION_ERROR",
      "Daftar TP dalam ATP tidak boleh duplikat."
    );
  }

  const projectObjectives = await listObjectivesByProject(
    supabase,
    userId,
    pathway.project_id
  );
  const validObjectiveIds = new Set(projectObjectives.map((o) => o.id));
  for (const objectiveId of orderedObjectiveIds) {
    if (!validObjectiveIds.has(objectiveId)) {
      throw new CurriculumServiceError(
        "VALIDATION_ERROR",
        "Semua TP dalam ATP harus berasal dari proyek yang sama."
      );
    }
  }

  const { error: deleteError } = await supabase
    .from("learning_pathway_items")
    .delete()
    .eq("pathway_id", pathwayId);
  if (deleteError) throw deleteError;

  const inserted: LearningPathwayItemRecord[] = [];
  for (let index = 0; index < orderedObjectiveIds.length; index++) {
    const objectiveId = orderedObjectiveIds[index];
    const { data, error } = await supabase
      .from("learning_pathway_items")
      .insert({
        pathway_id: pathwayId,
        learning_objective_id: objectiveId,
        sequence_number: index + 1,
      })
      .select("id, pathway_id, learning_objective_id, sequence_number, created_at")
      .single();

    if (error) throw error;
    inserted.push(data as LearningPathwayItemRecord);
  }

  return inserted;
}
