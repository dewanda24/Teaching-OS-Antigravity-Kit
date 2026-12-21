import type { SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";
import {
  extractTiptapPlainText,
  validateSectionContent,
  type SectionContent,
  type SectionType,
} from "@/schemas/module";
import {
  createAssessmentItem,
  replaceItemObjectives,
} from "@/services/assessments/assessment.service";
import {
  listObjectivesByProject,
  listOutcomesByVersion,
  listReferencesByVersion,
} from "@/services/curriculum/curriculum.service";
import {
  createModuleVersionSnapshot,
  getModuleWithSections,
  updateModuleSection,
} from "@/services/modules/module.service";
import { getProjectById } from "@/services/projects/project.service";
import {
  buildActivitiesPrompt,
  buildAssessmentItemsPrompt,
  buildModuleSectionPrompt,
} from "../prompts/module-section.prompt";
import {
  getAIProviderFromEnv,
  getDailyRequestLimit,
} from "../providers";
import {
  createModuleSectionOutputSchema,
  generatedActivitiesOutputSchema,
  generatedAssessmentItemsOutputSchema,
  type GenerateModuleRequest,
  type GenerationType,
  type ModuleSectionAIOutput,
} from "../schemas/generation.schemas";
import {
  AIServiceError,
  type AIProjectContext,
  type AIProvider,
  type AITokenUsage,
} from "../types/provider";
import { validatePedagogicalOutput } from "../validators/pedagogical.validator";

export interface AIGenerationRecord {
  id: string;
  user_id: string;
  project_id: string;
  module_id: string | null;
  target_section_id: string | null;
  generation_type: GenerationType;
  provider: string;
  model: string;
  prompt_version: string;
  input_data: Record<string, unknown>;
  output_data: Record<string, unknown> | null;
  validation_status: "pending" | "valid" | "invalid" | "failed";
  approval_status: "pending" | "approved" | "rejected" | "edited";
  error_message: string | null;
  token_usage: AITokenUsage | null;
  created_at: string;
  updated_at: string;
}

const GENERATION_COLUMNS =
  "id, user_id, project_id, module_id, target_section_id, generation_type, provider, model, prompt_version, input_data, output_data, validation_status, approval_status, error_message, token_usage, created_at, updated_at";

function summarizeSectionExcerpt(content: SectionContent): string {
  if (content.format === "tiptap") {
    return extractTiptapPlainText(content.doc).slice(0, 240);
  }
  return JSON.stringify(content.data).slice(0, 240);
}

/**
 * Membangun konteks proyek HANYA dari database (AI-GUIDELINES §4.3 & §6).
 * Tidak pernah menyertakan email, NIP, nama sekolah, atau data pribadi profil.
 */
export async function buildProjectContextFromDb(
  supabase: SupabaseClient,
  userId: string,
  projectId: string,
  moduleId: string,
  userInstruction?: string
): Promise<{
  context: AIProjectContext;
  moduleWithSections: Awaited<ReturnType<typeof getModuleWithSections>>;
}> {
  const project = await getProjectById(supabase, userId, projectId);
  if (!project) {
    throw new AIServiceError("NOT_FOUND", "Proyek tidak ditemukan.");
  }

  let moduleWithSections;
  try {
    moduleWithSections = await getModuleWithSections(
      supabase,
      userId,
      moduleId
    );
  } catch {
    throw new AIServiceError("NOT_FOUND", "Modul ajar tidak ditemukan.");
  }

  if (moduleWithSections.project_id !== project.id) {
    throw new AIServiceError(
      "NOT_FOUND",
      "Modul tidak ditemukan pada proyek tersebut."
    );
  }

  const [objectives, outcomes, curriculumRefs] = await Promise.all([
    listObjectivesByProject(supabase, userId, project.id).catch(() => []),
    project.curriculum_version_id
      ? listOutcomesByVersion(
        supabase,
        userId,
        project.curriculum_version_id,
        { phase: project.phase }
      ).catch(() => [])
      : Promise.resolve([]),
    project.curriculum_version_id
      ? listReferencesByVersion(
        supabase,
        userId,
        project.curriculum_version_id
      ).catch(() => [])
      : Promise.resolve([]),
  ]);

  // Kecualikan general_information karena berisi author_name/school_name (privasi AI-GUIDELINES §6),
  // sementara data pedagogisnya sudah tercakup lengkap di context.project.
  const existingSectionsSummary = moduleWithSections.sections
    .filter(
      (s) => s.status !== "empty" && s.section_type !== "general_information"
    )
    .map((s) => ({
      section_type: s.section_type,
      title: s.title,
      excerpt: summarizeSectionExcerpt(s.content),
    }));

  const context: AIProjectContext = {
    project: {
      education_level: project.education_level,
      phase: project.phase,
      grade: project.grade,
      subject: project.subject,
      topic: project.topic,
      allocation_minutes: project.allocation_minutes,
      learning_model: project.learning_model,
      learner_characteristics: project.learner_characteristics,
      facilities: project.facilities,
    },
    outcomes: outcomes.map((o) => ({
      phase: o.phase,
      element: o.element,
      description: o.description,
      source_reference: o.source_reference,
    })),
    objectives: objectives.map((tp) => ({
      id: tp.id,
      code: tp.code,
      description: tp.description,
      approval_status: tp.approval_status,
    })),
    curriculum_references: curriculumRefs.map((ref) => ({
      id: ref.id,
      title: ref.title,
      source_name: ref.source_name,
      source_url: ref.source_url,
      page_or_section: ref.page_or_section,
    })),
    existing_sections_summary: existingSectionsSummary,
    ...(userInstruction ? { user_instruction: userInstruction } : {}),
  };

  return { context, moduleWithSections };
}

async function consumeDailyRateLimit(
  supabase: SupabaseClient,
  dailyLimit: number
): Promise<void> {
  const { data, error } = await supabase.rpc("increment_ai_usage_if_allowed", {
    p_limit: dailyLimit,
  });

  if (error) {
    throw new AIServiceError(
      "INTERNAL",
      "Gagal memeriksa batas penggunaan AI harian."
    );
  }

  const row = Array.isArray(data) ? data[0] : data;
  const allowed = Boolean(row && typeof row === "object" && row.allowed);
  if (!allowed) {
    throw new AIServiceError(
      "RATE_LIMITED",
      `Batas permintaan AI harian (${dailyLimit} permintaan/hari) telah tercapai. Silakan lanjutkan menyunting secara manual atau coba kembali besok.`
    );
  }
}

async function recordTokenUsage(
  supabase: SupabaseClient,
  tokenUsage?: AITokenUsage
): Promise<void> {
  if (!tokenUsage?.total_tokens || tokenUsage.total_tokens <= 0) return;
  try {
    await supabase.rpc("add_ai_token_usage", {
      p_tokens: tokenUsage.total_tokens,
    });
  } catch {
    // Non-fatal: tetap tercatat pada kolom ai_generations.token_usage
  }
}

export interface GenerateDraftResult {
  generation_id: string;
  generation_type: GenerationType;
  section_type?: SectionType;
  target_section_id: string | null;
  content: unknown;
  rationale: string;
  assumptions: string[];
  referenced_tp_codes: string[];
  warnings: string[];
  validation_status: "valid";
  approval_status: "pending";
  provider: string;
  model: string;
  prompt_version: string;
}

export async function generateAIDraft(
  supabase: SupabaseClient,
  userId: string,
  request: GenerateModuleRequest,
  options?: {
    provider?: AIProvider;
    dailyLimit?: number;
  }
): Promise<GenerateDraftResult> {
  // 1 & 3. Verifikasi kepemilikan & bangun konteks proyek dari DB
  const { context, moduleWithSections } = await buildProjectContextFromDb(
    supabase,
    userId,
    request.project_id,
    request.module_id,
    request.context
  );

  let targetSectionId: string | null = null;
  if (request.generation_type === "module_section" && request.section_type) {
    const targetSection = moduleWithSections.sections.find(
      (s) => s.section_type === request.section_type
    );
    if (!targetSection) {
      throw new AIServiceError(
        "NOT_FOUND",
        `Bagian modul "${request.section_type}" tidak ditemukan.`
      );
    }
    targetSectionId = targetSection.id;
  }

  // 2. Cek & tambah kuota harian secara atomik
  const dailyLimit = options?.dailyLimit ?? getDailyRequestLimit();
  await consumeDailyRateLimit(supabase, dailyLimit);

  // 4. Siapkan provider & prompt ber-versi
  const provider = options?.provider ?? getAIProviderFromEnv();

  let promptBundle: {
    promptVersion: string;
    systemPrompt: string;
    userPrompt: string;
  };
  let outputSchema: z.ZodType<unknown>;

  if (request.generation_type === "module_section" && request.section_type) {
    promptBundle = buildModuleSectionPrompt(request.section_type, context);
    outputSchema = createModuleSectionOutputSchema(request.section_type);
  } else if (request.generation_type === "activities") {
    promptBundle = buildActivitiesPrompt(context);
    outputSchema = generatedActivitiesOutputSchema;
  } else {
    promptBundle = buildAssessmentItemsPrompt(context);
    outputSchema = generatedAssessmentItemsOutputSchema;
  }

  const inputLog = {
    generation_type: request.generation_type,
    section_type: request.section_type ?? null,
    context,
  };

  // 5 & 6. Panggil provider dengan 1x retry otomatis jika output tidak lolos schema Zod
  let structuredResult:
    | {
      data: unknown;
      provider: string;
      model: string;
      tokenUsage?: AITokenUsage;
    }
    | null = null;
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const retryNote =
        attempt === 2
          ? "\n\nPERINGATAN RETRY: Respons sebelumnya tidak lolos validasi schema JSON. Pastikan struktur JSON persis sesuai spesifikasi di atas."
          : "";

      structuredResult = await provider.generateStructured({
        systemPrompt: promptBundle.systemPrompt,
        userPrompt: `${promptBundle.userPrompt}${retryNote}`,
        schema: outputSchema,
      });
      lastError = null;
      break;
    } catch (error) {
      lastError = error;
      const isRetryableSchemaError =
        error instanceof AIServiceError && error.code === "AI_INVALID_OUTPUT";
      if (!isRetryableSchemaError || attempt === 2) {
        break;
      }
    }
  }

  if (!structuredResult || lastError) {
    const errMessage =
      lastError instanceof Error
        ? lastError.message
        : "Gagal menghasilkan output AI.";
    const errCode =
      lastError instanceof AIServiceError ? lastError.code : "AI_UNAVAILABLE";

    await supabase.from("ai_generations").insert({
      user_id: userId,
      project_id: request.project_id,
      module_id: request.module_id,
      target_section_id: targetSectionId,
      generation_type: request.generation_type,
      provider: provider.name,
      model: provider.model,
      prompt_version: promptBundle.promptVersion,
      input_data: inputLog,
      output_data: null,
      validation_status:
        errCode === "AI_INVALID_OUTPUT" ? "invalid" : "failed",
      approval_status: "pending",
      error_message: errMessage,
      token_usage: null,
    });

    if (lastError instanceof AIServiceError) {
      throw lastError;
    }
    throw new AIServiceError("AI_UNAVAILABLE", errMessage);
  }

  await recordTokenUsage(supabase, structuredResult.tokenUsage);

  // 7. Validator pedagogis rule-based (AI-GUIDELINES §5)
  const pedagogicalCheck = validatePedagogicalOutput({
    generationType: request.generation_type,
    sectionType: request.section_type,
    context,
    output: structuredResult.data,
  });

  if (!pedagogicalCheck.valid) {
    const errorSummary = pedagogicalCheck.errors.join(" | ");
    await supabase.from("ai_generations").insert({
      user_id: userId,
      project_id: request.project_id,
      module_id: request.module_id,
      target_section_id: targetSectionId,
      generation_type: request.generation_type,
      provider: structuredResult.provider,
      model: structuredResult.model,
      prompt_version: promptBundle.promptVersion,
      input_data: inputLog,
      output_data: {
        raw: structuredResult.data,
        validation_errors: pedagogicalCheck.errors,
      },
      validation_status: "invalid",
      approval_status: "pending",
      error_message: errorSummary,
      token_usage: structuredResult.tokenUsage ?? null,
    });

    throw new AIServiceError(
      "AI_INVALID_OUTPUT",
      "Output AI tidak lolos pemeriksaan validasi pedagogis. Silakan coba generate ulang atau susun manual.",
      pedagogicalCheck.errors
    );
  }

  // 8. Simpan ke ai_generations sebagai DRAFT (approval_status = pending)
  const sanitized = pedagogicalCheck.sanitizedOutput as Record<string, unknown>;
  const { data: savedRow, error: saveError } = await supabase
    .from("ai_generations")
    .insert({
      user_id: userId,
      project_id: request.project_id,
      module_id: request.module_id,
      target_section_id: targetSectionId,
      generation_type: request.generation_type,
      provider: structuredResult.provider,
      model: structuredResult.model,
      prompt_version: promptBundle.promptVersion,
      input_data: inputLog,
      output_data: {
        ...sanitized,
        warnings: pedagogicalCheck.warnings,
      },
      validation_status: "valid",
      approval_status: "pending",
      error_message: null,
      token_usage: structuredResult.tokenUsage ?? null,
    })
    .select(GENERATION_COLUMNS)
    .single();

  if (saveError) throw saveError;
  const generation = savedRow as AIGenerationRecord;

  const contentField =
    request.generation_type === "module_section"
      ? (sanitized as unknown as ModuleSectionAIOutput).content
      : sanitized;

  return {
    generation_id: generation.id,
    generation_type: request.generation_type,
    section_type: request.section_type,
    target_section_id: targetSectionId,
    content: contentField,
    rationale: String(sanitized.rationale ?? ""),
    assumptions: Array.isArray(sanitized.assumptions)
      ? (sanitized.assumptions as string[])
      : [],
    referenced_tp_codes: Array.isArray(sanitized.referenced_tp_codes)
      ? (sanitized.referenced_tp_codes as string[])
      : [],
    warnings: pedagogicalCheck.warnings,
    validation_status: "valid",
    approval_status: "pending",
    provider: generation.provider,
    model: generation.model,
    prompt_version: generation.prompt_version,
  };
}

async function getOwnedGenerationOrThrow(
  supabase: SupabaseClient,
  userId: string,
  generationId: string
): Promise<AIGenerationRecord> {
  const { data, error } = await supabase
    .from("ai_generations")
    .select(GENERATION_COLUMNS)
    .eq("id", generationId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw error;
  const row = data as AIGenerationRecord | null;
  if (!row) {
    throw new AIServiceError("NOT_FOUND", "Riwayat generasi AI tidak ditemukan.");
  }

  const project = await getProjectById(supabase, userId, row.project_id);
  if (!project) {
    throw new AIServiceError("NOT_FOUND", "Riwayat generasi AI tidak ditemukan.");
  }

  return row;
}

export async function approveAIGeneration(
  supabase: SupabaseClient,
  userId: string,
  generationId: string,
  editedContent?: unknown,
  options?: { targetAssessmentId?: string }
): Promise<{
  generation: AIGenerationRecord;
  applied_section_id: string | null;
  applied_item_ids: string[];
  snapshot_created: boolean;
}> {
  const generation = await getOwnedGenerationOrThrow(
    supabase,
    userId,
    generationId
  );

  if (generation.validation_status !== "valid" || !generation.output_data) {
    throw new AIServiceError(
      "VALIDATION_ERROR",
      "Hanya hasil generasi yang lolos validasi yang dapat disetujui."
    );
  }

  if (generation.approval_status !== "pending") {
    throw new AIServiceError(
      "CONFLICT",
      `Generasi ini sudah berstatus "${generation.approval_status}".`
    );
  }

  let appliedSectionId: string | null = null;
  const appliedItemIds: string[] = [];
  let snapshotCreated = false;

  if (generation.generation_type === "module_section") {
    if (!generation.module_id || !generation.target_section_id) {
      throw new AIServiceError(
        "VALIDATION_ERROR",
        "Generasi ini tidak memiliki section target."
      );
    }

    const mod = await getModuleWithSections(
      supabase,
      userId,
      generation.module_id
    );
    const targetSection = mod.sections.find(
      (s) => s.id === generation.target_section_id
    );
    if (!targetSection) {
      throw new AIServiceError(
        "NOT_FOUND",
        "Bagian modul target tidak ditemukan."
      );
    }

    const contentToApply =
      editedContent !== undefined
        ? editedContent
        : generation.output_data.content;

    const validated = validateSectionContent(
      targetSection.section_type,
      contentToApply
    );
    if (!validated.success) {
      throw new AIServiceError(
        "VALIDATION_ERROR",
        "Konten yang disetujui tidak valid terhadap schema bagian modul.",
        validated.error.issues
      );
    }

    // Jika section target sudah approved, buat snapshot module_versions terlebih dahulu (AI-GUIDELINES §4.10)
    if (targetSection.status === "approved") {
      await createModuleVersionSnapshot(supabase, userId, mod.id, {
        label: `Auto-snapshot sebelum menerapkan draft AI (${targetSection.title})`,
      });
      snapshotCreated = true;
    }

    await updateModuleSection(supabase, userId, targetSection.id, {
      content: validated.data,
      status: "draft",
    });
    appliedSectionId = targetSection.id;
  } else if (generation.generation_type === "assessment_items") {
    const targetAssessmentId = options?.targetAssessmentId;
    if (!targetAssessmentId) {
      throw new AIServiceError(
        "VALIDATION_ERROR",
        "target_assessment_id wajib diisi untuk menerapkan soal hasil AI."
      );
    }

    // Pastikan asesmen target milik user DAN berasal dari proyek/modul yang sama dengan generasi AI
    const { data: targetAssessment, error: targetAssessmentError } =
      await supabase
        .from("assessments")
        .select("id, project_id, module_id")
        .eq("id", targetAssessmentId)
        .maybeSingle();

    if (targetAssessmentError) throw targetAssessmentError;
    const assessmentRow = targetAssessment as {
      id: string;
      project_id: string;
      module_id: string;
    } | null;

    if (!assessmentRow) {
      throw new AIServiceError("NOT_FOUND", "Asesmen target tidak ditemukan.");
    }

    if (
      assessmentRow.project_id !== generation.project_id ||
      (generation.module_id &&
        assessmentRow.module_id !== generation.module_id)
    ) {
      throw new AIServiceError(
        "VALIDATION_ERROR",
        "Asesmen target harus berasal dari proyek dan modul yang sama dengan hasil generasi AI."
      );
    }

    const payloadCandidate =
      editedContent !== undefined ? editedContent : generation.output_data;
    const parsedItems =
      generatedAssessmentItemsOutputSchema.safeParse(payloadCandidate);

    if (!parsedItems.success) {
      throw new AIServiceError(
        "VALIDATION_ERROR",
        "Daftar soal hasil AI tidak sesuai schema.",
        parsedItems.error.issues
      );
    }

    const projectObjectives = await listObjectivesByProject(
      supabase,
      userId,
      generation.project_id
    );
    const tpCodeToId = new Map(
      projectObjectives.map((obj) => [obj.code, obj.id])
    );

    for (const generatedItem of parsedItems.data.items) {
      const createdItem = await createAssessmentItem(
        supabase,
        userId,
        targetAssessmentId,
        {
          question_type: generatedItem.question_type,
          question: generatedItem.question,
          options: generatedItem.options ?? null,
          answer_key: generatedItem.answer_key,
          explanation: generatedItem.explanation,
          score: generatedItem.score,
          approval_status: "draft",
        }
      );

      const mappedObjectiveIds = generatedItem.tp_codes
        .map((code) => tpCodeToId.get(code))
        .filter((id): id is string => Boolean(id));

      if (mappedObjectiveIds.length > 0) {
        await replaceItemObjectives(
          supabase,
          userId,
          createdItem.id,
          mappedObjectiveIds
        );
      }

      appliedItemIds.push(createdItem.id);
    }
  }

  const nextApprovalStatus =
    editedContent !== undefined ? "edited" : "approved";

  const { data: updatedGen, error: updateError } = await supabase
    .from("ai_generations")
    .update({ approval_status: nextApprovalStatus })
    .eq("id", generation.id)
    .eq("user_id", userId)
    .select(GENERATION_COLUMNS)
    .single();

  if (updateError) throw updateError;

  return {
    generation: updatedGen as AIGenerationRecord,
    applied_section_id: appliedSectionId,
    applied_item_ids: appliedItemIds,
    snapshot_created: snapshotCreated,
  };
}

export async function rejectAIGeneration(
  supabase: SupabaseClient,
  userId: string,
  generationId: string
): Promise<AIGenerationRecord> {
  const generation = await getOwnedGenerationOrThrow(
    supabase,
    userId,
    generationId
  );

  if (generation.approval_status !== "pending") {
    throw new AIServiceError(
      "CONFLICT",
      `Generasi ini sudah berstatus "${generation.approval_status}".`
    );
  }

  const { data, error } = await supabase
    .from("ai_generations")
    .update({ approval_status: "rejected" })
    .eq("id", generation.id)
    .eq("user_id", userId)
    .select(GENERATION_COLUMNS)
    .single();

  if (error) throw error;
  return data as AIGenerationRecord;
}

export async function listProjectAIGenerations(
  supabase: SupabaseClient,
  userId: string,
  projectId: string,
  limit = 20
): Promise<AIGenerationRecord[]> {
  const project = await getProjectById(supabase, userId, projectId);
  if (!project) {
    throw new AIServiceError("NOT_FOUND", "Proyek tidak ditemukan.");
  }

  const { data, error } = await supabase
    .from("ai_generations")
    .select(GENERATION_COLUMNS)
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(Math.min(Math.max(limit, 1), 100));

  if (error) throw error;
  return (data ?? []) as AIGenerationRecord[];
}
