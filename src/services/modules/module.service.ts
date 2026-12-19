import type { SupabaseClient } from "@supabase/supabase-js";
import type { ApiErrorCode } from "@/lib/api-response";
import {
  SECTION_DEFINITIONS,
  SECTION_DEFINITION_MAP,
  createDefaultSectionContent,
  isSectionContentEmpty,
  validateSectionContent,
  type CreateModuleInput,
  type CreateModuleVersionInput,
  type ModuleStatus,
  type SectionContent,
  type SectionStatus,
  type SectionType,
  type UpdateModuleInput,
} from "@/schemas/module";
import { getProfileByUserId } from "@/services/profiles/profile.service";
import { getProjectById } from "@/services/projects/project.service";

export class ModuleServiceError extends Error {
  readonly code: ApiErrorCode;
  readonly details?: unknown;

  constructor(code: ApiErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = "ModuleServiceError";
    this.code = code;
    this.details = details;
  }
}

export interface ModuleRecord {
  id: string;
  project_id: string;
  title: string;
  status: ModuleStatus;
  version_number: number;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ModuleSectionRecord {
  id: string;
  module_id: string;
  section_type: SectionType;
  title: string;
  content: SectionContent;
  sequence_number: number;
  status: SectionStatus;
  created_at: string;
  updated_at: string;
}

export interface ModuleWithSections extends ModuleRecord {
  sections: ModuleSectionRecord[];
}

export interface ModuleVersionRecord {
  id: string;
  module_id: string;
  version_number: number;
  snapshot: {
    module: {
      id: string;
      title: string;
      status: ModuleStatus;
      version_number: number;
    };
    sections: Array<{
      section_type: SectionType;
      title: string;
      content: SectionContent;
      sequence_number: number;
      status: SectionStatus;
    }>;
  };
  label: string | null;
  created_by: string;
  created_at: string;
}

const MODULE_COLUMNS =
  "id, project_id, title, status, version_number, deleted_at, created_at, updated_at";

const SECTION_COLUMNS =
  "id, module_id, section_type, title, content, sequence_number, status, created_at, updated_at";

const VERSION_COLUMNS =
  "id, module_id, version_number, snapshot, label, created_by, created_at";

function getPgErrorCode(error: unknown): string {
  if (!error || typeof error !== "object") return "";
  return "code" in error ? String(error.code) : "";
}

async function getOwnedModuleOrThrow(
  supabase: SupabaseClient,
  userId: string,
  moduleId: string
): Promise<ModuleRecord> {
  const { data, error } = await supabase
    .from("modules")
    .select(MODULE_COLUMNS)
    .eq("id", moduleId)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) throw error;
  const mod = data as ModuleRecord | null;
  if (!mod) {
    throw new ModuleServiceError("NOT_FOUND", "Modul ajar tidak ditemukan.");
  }

  const project = await getProjectById(supabase, userId, mod.project_id);
  if (!project) {
    throw new ModuleServiceError("NOT_FOUND", "Modul ajar tidak ditemukan.");
  }

  return mod;
}

export async function listModulesByProject(
  supabase: SupabaseClient,
  userId: string,
  projectId: string
): Promise<ModuleRecord[]> {
  const project = await getProjectById(supabase, userId, projectId);
  if (!project) {
    throw new ModuleServiceError("NOT_FOUND", "Proyek tidak ditemukan.");
  }

  const { data, error } = await supabase
    .from("modules")
    .select(MODULE_COLUMNS)
    .eq("project_id", projectId)
    .is("deleted_at", null)
    .order("updated_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as ModuleRecord[];
}

export async function listRecentModulesForUser(
  supabase: SupabaseClient,
  userId: string,
  limit = 20
): Promise<Array<ModuleRecord & { project_name: string }>> {
  const { data: projectsData, error: projectsError } = await supabase
    .from("projects")
    .select("id, name")
    .eq("user_id", userId)
    .is("deleted_at", null);

  if (projectsError) throw projectsError;
  const projects = (projectsData ?? []) as Array<{ id: string; name: string }>;
  if (projects.length === 0) return [];

  const projectNameMap = new Map(projects.map((p) => [p.id, p.name]));

  const { data: modulesData, error: modulesError } = await supabase
    .from("modules")
    .select(MODULE_COLUMNS)
    .is("deleted_at", null)
    .order("updated_at", { ascending: false })
    .limit(limit);

  if (modulesError) throw modulesError;

  return ((modulesData ?? []) as ModuleRecord[])
    .filter((mod) => projectNameMap.has(mod.project_id))
    .map((mod) => ({
      ...mod,
      project_name: projectNameMap.get(mod.project_id) ?? "Proyek",
    }));
}

export async function getModuleWithSections(
  supabase: SupabaseClient,
  userId: string,
  moduleId: string
): Promise<ModuleWithSections> {
  const mod = await getOwnedModuleOrThrow(supabase, userId, moduleId);

  const { data, error } = await supabase
    .from("module_sections")
    .select(SECTION_COLUMNS)
    .eq("module_id", mod.id)
    .order("sequence_number", { ascending: true });

  if (error) throw error;

  return {
    ...mod,
    sections: (data ?? []) as ModuleSectionRecord[],
  };
}

export async function createModuleWithDefaultSections(
  supabase: SupabaseClient,
  userId: string,
  projectId: string,
  input: CreateModuleInput
): Promise<ModuleWithSections> {
  const project = await getProjectById(supabase, userId, projectId);
  if (!project) {
    throw new ModuleServiceError("NOT_FOUND", "Proyek tidak ditemukan.");
  }

  const profile = await getProfileByUserId(supabase, userId).catch(() => null);

  const { data: createdModuleData, error: moduleError } = await supabase
    .from("modules")
    .insert({
      project_id: projectId,
      title: input.title.trim(),
      status: "draft",
      version_number: 1,
    })
    .select(MODULE_COLUMNS)
    .single();

  if (moduleError) throw moduleError;
  const createdModule = createdModuleData as ModuleRecord;

  const defaultCtx = {
    authorName: profile?.full_name ?? "",
    schoolName: profile?.school_name ?? profile?.institution ?? "",
    educationLevel: project.education_level,
    phase: project.phase,
    grade: project.grade,
    subject: project.subject,
    topic: project.topic,
    allocationMinutes: project.allocation_minutes,
    learningModel: project.learning_model,
    facilities: project.facilities,
  };

  const createdSections: ModuleSectionRecord[] = [];
  for (const def of SECTION_DEFINITIONS) {
    const content = createDefaultSectionContent(def.type, defaultCtx);
    const initialStatus: SectionStatus =
      def.type === "general_information" &&
      !isSectionContentEmpty(def.type, content)
        ? "draft"
        : "empty";

    const { data: sectionData, error: sectionError } = await supabase
      .from("module_sections")
      .insert({
        module_id: createdModule.id,
        section_type: def.type,
        title: def.title,
        content,
        sequence_number: def.sequenceNumber,
        status: initialStatus,
      })
      .select(SECTION_COLUMNS)
      .single();

    if (sectionError) throw sectionError;
    createdSections.push(sectionData as ModuleSectionRecord);
  }

  return {
    ...createdModule,
    sections: createdSections,
  };
}

export async function updateModule(
  supabase: SupabaseClient,
  userId: string,
  moduleId: string,
  input: UpdateModuleInput
): Promise<ModuleRecord> {
  await getOwnedModuleOrThrow(supabase, userId, moduleId);

  const patch: Record<string, unknown> = {};
  if (input.title !== undefined) patch.title = input.title.trim();
  if (input.status !== undefined) patch.status = input.status;

  const { data, error } = await supabase
    .from("modules")
    .update(patch)
    .eq("id", moduleId)
    .is("deleted_at", null)
    .select(MODULE_COLUMNS)
    .single();

  if (error) throw error;
  return data as ModuleRecord;
}

export async function createModuleSection(
  supabase: SupabaseClient,
  userId: string,
  moduleId: string,
  input: {
    section_type: SectionType;
    title?: string;
    content?: unknown;
    status?: SectionStatus;
  }
): Promise<ModuleSectionRecord> {
  await getOwnedModuleOrThrow(supabase, userId, moduleId);

  const def = SECTION_DEFINITION_MAP.get(input.section_type);
  if (!def) {
    throw new ModuleServiceError(
      "VALIDATION_ERROR",
      "Jenis section modul tidak valid."
    );
  }

  const contentCandidate =
    input.content !== undefined
      ? input.content
      : createDefaultSectionContent(input.section_type);
  const validated = validateSectionContent(input.section_type, contentCandidate);
  if (!validated.success) {
    throw new ModuleServiceError(
      "VALIDATION_ERROR",
      `Format konten untuk section "${def.title}" tidak valid.`,
      validated.error.issues
    );
  }

  const parsedContent = validated.data as SectionContent;
  const resolvedStatus =
    input.status ??
    (isSectionContentEmpty(input.section_type, parsedContent)
      ? "empty"
      : "draft");

  const { data, error } = await supabase
    .from("module_sections")
    .insert({
      module_id: moduleId,
      section_type: input.section_type,
      title: input.title?.trim() || def.title,
      content: parsedContent,
      sequence_number: def.sequenceNumber,
      status: resolvedStatus,
    })
    .select(SECTION_COLUMNS)
    .single();

  if (error) {
    if (getPgErrorCode(error) === "23505") {
      throw new ModuleServiceError(
        "CONFLICT",
        `Section "${def.title}" sudah ada pada modul ini.`
      );
    }
    throw error;
  }

  return data as ModuleSectionRecord;
}

export async function updateModuleSection(
  supabase: SupabaseClient,
  userId: string,
  sectionId: string,
  input: {
    title?: string;
    content?: unknown;
    status?: SectionStatus;
  },
  options?: { ifMatch?: string | null }
): Promise<ModuleSectionRecord> {
  const { data: existingData, error: fetchError } = await supabase
    .from("module_sections")
    .select(SECTION_COLUMNS)
    .eq("id", sectionId)
    .maybeSingle();

  if (fetchError) throw fetchError;
  const existing = existingData as ModuleSectionRecord | null;
  if (!existing) {
    throw new ModuleServiceError(
      "NOT_FOUND",
      "Bagian modul tidak ditemukan."
    );
  }

  // Verifikasi kepemilikan modul induk (mengembalikan 404 jika milik user lain)
  await getOwnedModuleOrThrow(supabase, userId, existing.module_id);

  // Deteksi konflik autosave dengan If-Match: <updated_at> (keputusan D14)
  if (options?.ifMatch) {
    const normalizedExpected = options.ifMatch.replace(/^"|"$/g, "").trim();
    const expectedTime = Date.parse(normalizedExpected);
    const currentTime = Date.parse(existing.updated_at);

    const exactMatch = normalizedExpected === existing.updated_at;
    const timestampMatch =
      !Number.isNaN(expectedTime) &&
      !Number.isNaN(currentTime) &&
      expectedTime === currentTime;

    if (!exactMatch && !timestampMatch) {
      throw new ModuleServiceError(
        "CONFLICT",
        "Bagian modul ini telah diperbarui di tab atau sesi lain. Muat ulang versi terbaru sebelum menyimpan kembali.",
        { server_updated_at: existing.updated_at }
      );
    }
  }

  const patch: Record<string, unknown> = {};
  if (input.title !== undefined) {
    patch.title = input.title.trim();
  }

  if (input.content !== undefined) {
    const validated = validateSectionContent(
      existing.section_type,
      input.content
    );
    if (!validated.success) {
      throw new ModuleServiceError(
        "VALIDATION_ERROR",
        `Konten bagian "${existing.title}" tidak sesuai format schema.`,
        validated.error.issues
      );
    }
    const parsedContent = validated.data as SectionContent;
    patch.content = parsedContent;

    if (input.status === undefined) {
      const empty = isSectionContentEmpty(existing.section_type, parsedContent);
      patch.status = empty
        ? "empty"
        : existing.status === "empty"
          ? "draft"
          : existing.status;
    }
  }

  if (input.status !== undefined) {
    patch.status = input.status;
  }

  const { data, error } = await supabase
    .from("module_sections")
    .update(patch)
    .eq("id", sectionId)
    .eq("module_id", existing.module_id)
    .select(SECTION_COLUMNS)
    .single();

  if (error) throw error;
  return data as ModuleSectionRecord;
}

export async function duplicateModule(
  supabase: SupabaseClient,
  userId: string,
  moduleId: string
): Promise<ModuleWithSections> {
  const source = await getModuleWithSections(supabase, userId, moduleId);

  const { data: copyModuleData, error: copyError } = await supabase
    .from("modules")
    .insert({
      project_id: source.project_id,
      title: `${source.title} (Salinan)`,
      status: "draft",
      version_number: 1,
    })
    .select(MODULE_COLUMNS)
    .single();

  if (copyError) throw copyError;
  const copyModule = copyModuleData as ModuleRecord;

  const copiedSections: ModuleSectionRecord[] = [];
  for (const section of source.sections) {
    const { data: secData, error: secError } = await supabase
      .from("module_sections")
      .insert({
        module_id: copyModule.id,
        section_type: section.section_type,
        title: section.title,
        content: section.content,
        sequence_number: section.sequence_number,
        status: section.status === "approved" ? "draft" : section.status,
      })
      .select(SECTION_COLUMNS)
      .single();

    if (secError) throw secError;
    copiedSections.push(secData as ModuleSectionRecord);
  }

  return {
    ...copyModule,
    sections: copiedSections,
  };
}

export async function listModuleVersions(
  supabase: SupabaseClient,
  userId: string,
  moduleId: string
): Promise<ModuleVersionRecord[]> {
  await getOwnedModuleOrThrow(supabase, userId, moduleId);

  const { data, error } = await supabase
    .from("module_versions")
    .select(VERSION_COLUMNS)
    .eq("module_id", moduleId)
    .order("version_number", { ascending: false });

  if (error) throw error;
  return (data ?? []) as ModuleVersionRecord[];
}

export async function createModuleVersionSnapshot(
  supabase: SupabaseClient,
  userId: string,
  moduleId: string,
  input?: CreateModuleVersionInput
): Promise<ModuleVersionRecord> {
  const current = await getModuleWithSections(supabase, userId, moduleId);
  const existingVersions = await listModuleVersions(supabase, userId, moduleId);
  const maxSavedVersion = existingVersions.reduce(
    (max, item) => Math.max(max, item.version_number),
    0
  );
  const snapshotVersionNumber = Math.max(
    current.version_number,
    maxSavedVersion + 1
  );

  const snapshot = {
    module: {
      id: current.id,
      title: current.title,
      status: current.status,
      version_number: snapshotVersionNumber,
    },
    sections: current.sections.map((section) => ({
      section_type: section.section_type,
      title: section.title,
      content: section.content,
      sequence_number: section.sequence_number,
      status: section.status,
    })),
  };

  const { data: versionData, error: versionError } = await supabase
    .from("module_versions")
    .insert({
      module_id: current.id,
      version_number: snapshotVersionNumber,
      snapshot,
      label: input?.label?.trim() || null,
      created_by: userId,
    })
    .select(VERSION_COLUMNS)
    .single();

  if (versionError) throw versionError;

  // Naikkan version_number aktif di tabel modules
  const { error: bumpError } = await supabase
    .from("modules")
    .update({ version_number: snapshotVersionNumber + 1 })
    .eq("id", current.id)
    .is("deleted_at", null);

  if (bumpError) throw bumpError;

  return versionData as ModuleVersionRecord;
}
