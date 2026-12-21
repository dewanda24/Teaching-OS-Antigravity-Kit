import type { SupabaseClient } from "@supabase/supabase-js";
import type { ApiErrorCode } from "@/lib/api-response";
import {
  auditFindingsArraySchema,
  type AuditFinding,
  type AuditStatus,
  type AuditType,
  type FindingStatus,
} from "@/schemas/audit";
import { listActivitiesByModule } from "@/services/activities/activity.service";
import { listAssessmentsByModule } from "@/services/assessments/assessment.service";
import { listObjectivesByProject } from "@/services/curriculum/curriculum.service";
import { getModuleWithSections } from "@/services/modules/module.service";
import { getProjectById } from "@/services/projects/project.service";
import { runRuleBasedAuditEngine } from "./rules.engine";

export class AuditServiceError extends Error {
  readonly code: ApiErrorCode;
  readonly details?: unknown;

  constructor(code: ApiErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = "AuditServiceError";
    this.code = code;
    this.details = details;
  }
}

export interface AuditRecord {
  id: string;
  audit_id: string;
  project_id: string;
  module_id: string;
  audit_type: AuditType;
  status: AuditStatus;
  summary: string;
  findings: AuditFinding[];
  created_at: string;
}

const AUDIT_COLUMNS =
  "id, project_id, module_id, audit_type, status, summary, findings, created_at";

function normalizeAuditRow(row: Record<string, unknown>): AuditRecord {
  const parsedFindings = auditFindingsArraySchema.safeParse(row.findings);
  const id = String(row.id);
  return {
    id,
    audit_id: id,
    project_id: String(row.project_id),
    module_id: String(row.module_id),
    audit_type: row.audit_type as AuditType,
    status: row.status as AuditStatus,
    summary: String(row.summary ?? ""),
    findings: parsedFindings.success ? parsedFindings.data : [],
    created_at: String(row.created_at),
  };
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
    throw new AuditServiceError("NOT_FOUND", "Modul ajar tidak ditemukan.");
  }

  const project = await getProjectById(supabase, userId, mod.project_id);
  if (!project) {
    throw new AuditServiceError("NOT_FOUND", "Modul ajar tidak ditemukan.");
  }

  return { mod, project };
}

async function getOwnedAuditOrThrow(
  supabase: SupabaseClient,
  userId: string,
  auditId: string
): Promise<AuditRecord> {
  const { data, error } = await supabase
    .from("audits")
    .select(AUDIT_COLUMNS)
    .eq("id", auditId)
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new AuditServiceError("NOT_FOUND", "Data audit tidak ditemukan.");
  }

  const row = data as Record<string, unknown>;
  const project = await getProjectById(
    supabase,
    userId,
    String(row.project_id)
  );
  if (!project) {
    throw new AuditServiceError("NOT_FOUND", "Data audit tidak ditemukan.");
  }

  return normalizeAuditRow(row);
}

export async function runModuleAudit(
  supabase: SupabaseClient,
  userId: string,
  moduleId: string
): Promise<AuditRecord> {
  const { mod, project } = await getOwnedModuleAndProject(
    supabase,
    userId,
    moduleId
  );

  const [objectives, activitiesResult, assessmentsResult] = await Promise.all([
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

  const result = runRuleBasedAuditEngine({
    project: {
      id: project.id,
      name: project.name,
      education_level: project.education_level,
      phase: project.phase,
      grade: project.grade,
      subject: project.subject,
      topic: project.topic,
      allocation_minutes: project.allocation_minutes,
    },
    module: {
      id: mod.id,
      title: mod.title,
      sections: mod.sections.map((s) => ({
        id: s.id,
        section_type: s.section_type,
        title: s.title,
        content: s.content,
        status: s.status,
      })),
    },
    objectives: objectives.map((o) => ({
      id: o.id,
      code: o.code,
      description: o.description,
    })),
    activities: activitiesResult.items.map((a) => ({
      id: a.id,
      title: a.title,
      instructions: a.instructions,
      duration_minutes: a.duration_minutes,
      stage: a.stage,
      objective_ids: a.objective_ids,
    })),
    assessments: assessmentsResult.assessments.map((a) => ({
      id: a.id,
      title: a.title,
      assessment_type: a.assessment_type,
      description: a.description,
      items: a.items.map((item) => ({
        id: item.id,
        question: item.question,
        score: item.score,
        objective_ids: item.objective_ids,
      })),
      rubric: a.rubric
        ? {
            id: a.rubric.id,
            title: a.rubric.title,
            criteria: a.rubric.criteria,
          }
        : null,
    })),
  });

  const { data, error } = await supabase
    .from("audits")
    .insert({
      project_id: project.id,
      module_id: mod.id,
      audit_type: "rule_based",
      status: "completed",
      summary: result.summary,
      findings: result.findings,
    })
    .select(AUDIT_COLUMNS)
    .single();

  if (error) throw error;
  return normalizeAuditRow(data as Record<string, unknown>);
}

export async function listModuleAudits(
  supabase: SupabaseClient,
  userId: string,
  moduleId: string,
  limit = 20
): Promise<AuditRecord[]> {
  const { mod, project } = await getOwnedModuleAndProject(
    supabase,
    userId,
    moduleId
  );

  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);

  const { data, error } = await supabase
    .from("audits")
    .select(AUDIT_COLUMNS)
    .eq("module_id", mod.id)
    .eq("project_id", project.id)
    .order("created_at", { ascending: false })
    .limit(safeLimit);

  if (error) throw error;
  return ((data ?? []) as Array<Record<string, unknown>>).map(
    normalizeAuditRow
  );
}

export async function updateAuditFindingStatus(
  supabase: SupabaseClient,
  userId: string,
  auditId: string,
  findingIndex: number,
  status: FindingStatus
): Promise<{ audit: AuditRecord; updated_index: number; finding: AuditFinding }> {
  if (!Number.isInteger(findingIndex) || findingIndex < 0) {
    throw new AuditServiceError(
      "VALIDATION_ERROR",
      "Indeks temuan harus berupa bilangan bulat non-negatif."
    );
  }

  const audit = await getOwnedAuditOrThrow(supabase, userId, auditId);

  if (findingIndex >= audit.findings.length) {
    throw new AuditServiceError(
      "NOT_FOUND",
      `Temuan pada indeks ${findingIndex} tidak ditemukan.`
    );
  }

  const nextFindings: AuditFinding[] = audit.findings.map((finding, idx) =>
    idx === findingIndex ? { ...finding, status } : finding
  );

  const { data, error } = await supabase
    .from("audits")
    .update({ findings: nextFindings })
    .eq("id", audit.id)
    .eq("project_id", audit.project_id)
    .select(AUDIT_COLUMNS)
    .single();

  if (error) throw error;
  const updatedAudit = normalizeAuditRow(data as Record<string, unknown>);

  return {
    audit: updatedAudit,
    updated_index: findingIndex,
    finding: updatedAudit.findings[findingIndex],
  };
}
