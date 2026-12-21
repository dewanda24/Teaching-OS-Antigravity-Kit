import type { SupabaseClient } from "@supabase/supabase-js";
import type { ApiErrorCode } from "@/lib/api-response";
import {
  LOGO_ALLOWED_MIME_TYPES,
  LOGO_MAX_BYTES,
  type DocumentExportStatus,
  type DocumentFormat,
} from "@/schemas/document";
import { listActivitiesByModule } from "@/services/activities/activity.service";
import { listAssessmentsByModule } from "@/services/assessments/assessment.service";
import { listObjectivesByProject } from "@/services/curriculum/curriculum.service";
import { getModuleWithSections } from "@/services/modules/module.service";
import { getProfileByUserId } from "@/services/profiles/profile.service";
import { getProjectById } from "@/services/projects/project.service";
import {
  buildTeachingModuleDocument,
  type TeachingModuleDocument,
} from "./document-structure";
import { renderModuleToDocx } from "./renderers/docx.renderer";
import { renderModuleToPdf } from "./renderers/pdf.renderer";

export const EXPORTS_BUCKET = "exports";
export const SCHOOL_ASSETS_BUCKET = "school-assets";
export const SIGNED_URL_EXPIRES_SECONDS = 300; // 5 menit

export class DocumentServiceError extends Error {
  readonly code: ApiErrorCode;
  readonly details?: unknown;

  constructor(code: ApiErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = "DocumentServiceError";
    this.code = code;
    this.details = details;
  }
}

export interface DocumentExportRecord {
  id: string;
  export_id: string;
  project_id: string;
  module_id: string;
  format: DocumentFormat;
  storage_path: string;
  status: DocumentExportStatus;
  error_message: string | null;
  created_at: string;
}

export interface ExportModuleResult {
  export_id: string;
  status: DocumentExportStatus;
  format: DocumentFormat;
  download_url: string;
  storage_path: string;
  created_at: string;
}

const EXPORT_COLUMNS =
  "id, project_id, module_id, format, storage_path, status, error_message, created_at";

function normalizeExportRow(row: Record<string, unknown>): DocumentExportRecord {
  const id = String(row.id);
  return {
    id,
    export_id: id,
    project_id: String(row.project_id),
    module_id: String(row.module_id),
    format: row.format as DocumentFormat,
    storage_path: String(row.storage_path ?? ""),
    status: row.status as DocumentExportStatus,
    error_message: row.error_message ? String(row.error_message) : null,
    created_at: String(row.created_at),
  };
}

function sanitizeFileSlug(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return slug || "modul-ajar";
}

function inferLogoType(
  storagePath: string
): "png" | "jpg" | "webp" {
  const lower = storagePath.toLowerCase();
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "jpg";
  if (lower.endsWith(".webp")) return "webp";
  return "png";
}

async function getOwnedModuleAndProject(
  supabase: SupabaseClient,
  userId: string,
  moduleId: string
) {
  let mod;
  try {
    mod = await getModuleWithSections(supabase, userId, moduleId);
  } catch {
    throw new DocumentServiceError("NOT_FOUND", "Modul ajar tidak ditemukan.");
  }

  const project = await getProjectById(supabase, userId, mod.project_id);
  if (!project) {
    throw new DocumentServiceError("NOT_FOUND", "Modul ajar tidak ditemukan.");
  }

  return { mod, project };
}

async function loadLogoBytes(
  supabase: SupabaseClient,
  logoPath: string | null | undefined
): Promise<{ bytes: Uint8Array; type: "png" | "jpg" | "webp" } | null> {
  if (!logoPath) return null;
  try {
    const { data, error } = await supabase.storage
      .from(SCHOOL_ASSETS_BUCKET)
      .download(logoPath);
    if (error || !data) return null;
    const arrayBuffer = await data.arrayBuffer();
    return {
      bytes: new Uint8Array(arrayBuffer),
      type: inferLogoType(logoPath),
    };
  } catch {
    return null;
  }
}

export async function getModuleDocumentPreview(
  supabase: SupabaseClient,
  userId: string,
  moduleId: string
): Promise<TeachingModuleDocument> {
  const { mod, project } = await getOwnedModuleAndProject(
    supabase,
    userId,
    moduleId
  );

  const [profile, objectives, activitiesResult, assessmentsResult] =
    await Promise.all([
      getProfileByUserId(supabase, userId).catch(() => null),
      listObjectivesByProject(supabase, userId, project.id).catch(() => []),
      listActivitiesByModule(supabase, userId, mod.id).catch(() => ({
        items: [],
        summary: {
          allocation_minutes: project.allocation_minutes,
          total_minutes: 0,
          remaining_minutes: project.allocation_minutes,
          by_stage: { opening: 0, core: 0, closing: 0 },
          status: "under" as const,
        },
        mapped_objective_ids: [],
        unmapped_objective_ids: [],
      })),
      listAssessmentsByModule(supabase, userId, mod.id).catch(() => ({
        assessments: [],
        mapped_objective_ids: [],
        unmapped_objective_ids: [],
      })),
    ]);

  return buildTeachingModuleDocument({
    profile,
    project: {
      name: project.name,
      education_level: project.education_level,
      phase: project.phase,
      grade: project.grade,
      subject: project.subject,
      topic: project.topic,
      allocation_minutes: project.allocation_minutes,
      learning_model: project.learning_model,
      facilities: project.facilities,
    },
    module: {
      title: mod.title,
      version_number: mod.version_number,
      sections: mod.sections.map((s) => ({
        section_type: s.section_type,
        title: s.title,
        status: s.status,
        content: s.content,
        sequence_number: s.sequence_number,
      })),
    },
    objectives: objectives.map((o) => ({
      id: o.id,
      code: o.code,
      description: o.description,
    })),
    activities: activitiesResult.items.map((a) => ({
      sequence_number: a.sequence_number,
      stage: a.stage,
      title: a.title,
      instructions: a.instructions,
      duration_minutes: a.duration_minutes,
      method: a.method,
      media_resources: a.media_resources,
      objective_ids: a.objective_ids,
    })),
    assessments: assessmentsResult.assessments.map((a) => ({
      title: a.title,
      assessment_type: a.assessment_type,
      description: a.description,
      total_score: a.total_score,
      items: a.items.map((item) => ({
        sequence_number: item.sequence_number,
        question_type: item.question_type,
        question: item.question,
        options: item.options,
        answer_key: item.answer_key,
        explanation: item.explanation,
        score: item.score,
        objective_ids: item.objective_ids,
      })),
      rubric: a.rubric
        ? {
            title: a.rubric.title,
            criteria: a.rubric.criteria,
          }
        : null,
    })),
  });
}

export async function exportModuleDocument(
  supabase: SupabaseClient,
  userId: string,
  moduleId: string,
  format: DocumentFormat,
  options?: {
    renderDocx?: typeof renderModuleToDocx;
    renderPdf?: typeof renderModuleToPdf;
  }
): Promise<ExportModuleResult> {
  const { mod, project } = await getOwnedModuleAndProject(
    supabase,
    userId,
    moduleId
  );

  // 1. Catat row awal berstatus processing
  const { data: initialRow, error: insertError } = await supabase
    .from("document_exports")
    .insert({
      project_id: project.id,
      module_id: mod.id,
      format,
      storage_path: "",
      status: "processing",
      error_message: null,
    })
    .select(EXPORT_COLUMNS)
    .single();

  if (insertError) throw insertError;
  const exportRecord = normalizeExportRow(
    initialRow as Record<string, unknown>
  );
  const storagePath = `${userId}/${exportRecord.id}.${format}`;

  try {
    // 2. Bangun struktur dokumen & muat logo opsional
    const docModel = await getModuleDocumentPreview(supabase, userId, mod.id);
    const logo = await loadLogoBytes(supabase, docModel.school.school_logo_path);

    // 3. Render buffer DOCX atau PDF
    const docxFn = options?.renderDocx ?? renderModuleToDocx;
    const pdfFn = options?.renderPdf ?? renderModuleToPdf;
    const buffer =
      format === "docx"
        ? await docxFn(docModel, { logo })
        : await pdfFn(docModel, { logo });

    const contentType =
      format === "docx"
        ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        : "application/pdf";

    // 4. Unggah ke bucket private Storage `exports`
    const { error: uploadError } = await supabase.storage
      .from(EXPORTS_BUCKET)
      .upload(storagePath, buffer, {
        contentType,
        upsert: true,
      });

    if (uploadError) {
      throw new Error(uploadError.message || "Gagal mengunggah dokumen ke penyimpanan.");
    }

    // 5. Perbarui row menjadi completed
    const { data: updatedRow, error: updateError } = await supabase
      .from("document_exports")
      .update({
        storage_path: storagePath,
        status: "completed",
        error_message: null,
      })
      .eq("id", exportRecord.id)
      .eq("project_id", project.id)
      .select(EXPORT_COLUMNS)
      .single();

    if (updateError) throw updateError;
    const completed = normalizeExportRow(updatedRow as Record<string, unknown>);

    // 6. Buat signed URL berumur pendek
    const downloadFileName = `${sanitizeFileSlug(mod.title)}.${format}`;
    const { data: signedData, error: signedError } = await supabase.storage
      .from(EXPORTS_BUCKET)
      .createSignedUrl(storagePath, SIGNED_URL_EXPIRES_SECONDS, {
        download: downloadFileName,
      });

    if (signedError || !signedData?.signedUrl) {
      throw new Error(
        signedError?.message || "Gagal membuat tautan unduhan sementara."
      );
    }

    return {
      export_id: completed.id,
      status: completed.status,
      format: completed.format,
      download_url: signedData.signedUrl,
      storage_path: storagePath,
      created_at: completed.created_at,
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal mengekspor dokumen.";

    await supabase
      .from("document_exports")
      .update({
        status: "failed",
        error_message: message.slice(0, 500),
      })
      .eq("id", exportRecord.id)
      .eq("project_id", project.id);

    throw new DocumentServiceError(
      "INTERNAL",
      `Ekspor ${format.toUpperCase()} gagal: ${message}`
    );
  }
}

export async function listModuleExports(
  supabase: SupabaseClient,
  userId: string,
  moduleId: string,
  limit = 20
): Promise<DocumentExportRecord[]> {
  const { mod, project } = await getOwnedModuleAndProject(
    supabase,
    userId,
    moduleId
  );
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);

  const { data, error } = await supabase
    .from("document_exports")
    .select(EXPORT_COLUMNS)
    .eq("module_id", mod.id)
    .eq("project_id", project.id)
    .order("created_at", { ascending: false })
    .limit(safeLimit);

  if (error) throw error;
  return ((data ?? []) as Array<Record<string, unknown>>).map(
    normalizeExportRow
  );
}

export async function createExportDownloadUrl(
  supabase: SupabaseClient,
  userId: string,
  exportId: string
): Promise<{
  export_id: string;
  format: DocumentFormat;
  download_url: string;
  expires_in_seconds: number;
}> {
  const { data, error } = await supabase
    .from("document_exports")
    .select(EXPORT_COLUMNS)
    .eq("id", exportId)
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new DocumentServiceError("NOT_FOUND", "Data ekspor tidak ditemukan.");
  }

  const record = normalizeExportRow(data as Record<string, unknown>);
  const project = await getProjectById(supabase, userId, record.project_id);
  if (!project) {
    throw new DocumentServiceError("NOT_FOUND", "Data ekspor tidak ditemukan.");
  }

  if (record.status !== "completed" || !record.storage_path) {
    throw new DocumentServiceError(
      "CONFLICT",
      "Dokumen ekspor ini belum siap diunduh."
    );
  }

  const { data: signedData, error: signedError } = await supabase.storage
    .from(EXPORTS_BUCKET)
    .createSignedUrl(record.storage_path, SIGNED_URL_EXPIRES_SECONDS, {
      download: `${sanitizeFileSlug(project.topic || project.name)}.${record.format}`,
    });

  if (signedError || !signedData?.signedUrl) {
    throw new DocumentServiceError(
      "INTERNAL",
      "Gagal membuat tautan unduhan sementara."
    );
  }

  return {
    export_id: record.id,
    format: record.format,
    download_url: signedData.signedUrl,
    expires_in_seconds: SIGNED_URL_EXPIRES_SECONDS,
  };
}

export async function uploadSchoolLogo(
  supabase: SupabaseClient,
  userId: string,
  file: { bytes: Uint8Array; contentType: string; size: number }
): Promise<{ school_logo_path: string; signed_url: string | null }> {
  if (
    !LOGO_ALLOWED_MIME_TYPES.includes(
      file.contentType as (typeof LOGO_ALLOWED_MIME_TYPES)[number]
    )
  ) {
    throw new DocumentServiceError(
      "VALIDATION_ERROR",
      "Format logo harus PNG, JPEG, atau WebP."
    );
  }

  if (file.size <= 0 || file.size > LOGO_MAX_BYTES) {
    throw new DocumentServiceError(
      "VALIDATION_ERROR",
      "Ukuran file logo maksimal 2 MB."
    );
  }

  const ext =
    file.contentType === "image/jpeg"
      ? "jpg"
      : file.contentType === "image/webp"
        ? "webp"
        : "png";
  const storagePath = `${userId}/logo.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(SCHOOL_ASSETS_BUCKET)
    .upload(storagePath, file.bytes, {
      contentType: file.contentType,
      upsert: true,
    });

  if (uploadError) {
    throw new DocumentServiceError(
      "INTERNAL",
      `Gagal mengunggah logo sekolah: ${uploadError.message}`
    );
  }

  const { error: profileError } = await supabase
    .from("profiles")
    .update({ school_logo_path: storagePath })
    .eq("id", userId);

  if (profileError) throw profileError;

  const { data: signedData } = await supabase.storage
    .from(SCHOOL_ASSETS_BUCKET)
    .createSignedUrl(storagePath, SIGNED_URL_EXPIRES_SECONDS);

  return {
    school_logo_path: storagePath,
    signed_url: signedData?.signedUrl ?? null,
  };
}

export async function deleteSchoolLogo(
  supabase: SupabaseClient,
  userId: string
): Promise<{ school_logo_path: null }> {
  const profile = await getProfileByUserId(supabase, userId);
  if (profile?.school_logo_path) {
    await supabase.storage
      .from(SCHOOL_ASSETS_BUCKET)
      .remove([profile.school_logo_path]);
  }

  const { error } = await supabase
    .from("profiles")
    .update({ school_logo_path: null })
    .eq("id", userId);

  if (error) throw error;
  return { school_logo_path: null };
}

export async function getSchoolLogoSignedUrl(
  supabase: SupabaseClient,
  logoPath: string | null | undefined
): Promise<string | null> {
  if (!logoPath) return null;
  try {
    const { data, error } = await supabase.storage
      .from(SCHOOL_ASSETS_BUCKET)
      .createSignedUrl(logoPath, SIGNED_URL_EXPIRES_SECONDS);
    if (error || !data?.signedUrl) return null;
    return data.signedUrl;
  } catch {
    return null;
  }
}
