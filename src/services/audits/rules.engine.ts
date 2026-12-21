import {
  isSectionContentEmpty,
  type GeneralInformationContent,
  type SectionContent,
  type SectionStatus,
  type SectionType,
} from "@/schemas/module";
import type { AuditFinding } from "@/schemas/audit";

export interface AuditProjectInput {
  id: string;
  name: string;
  education_level: string;
  phase: string;
  grade: string;
  subject: string;
  topic: string;
  allocation_minutes: number;
}

export interface AuditSectionInput {
  id: string;
  section_type: SectionType;
  title: string;
  content: SectionContent;
  status: SectionStatus;
}

export interface AuditObjectiveInput {
  id: string;
  code: string;
  description: string;
}

export interface AuditActivityInput {
  id: string;
  title: string;
  instructions: string;
  duration_minutes: number;
  stage: string;
  objective_ids: string[];
}

export interface AuditAssessmentInput {
  id: string;
  title: string;
  assessment_type: string;
  description: string | null;
  items: Array<{
    id: string;
    question: string;
    score: number;
    objective_ids: string[];
  }>;
  rubric: {
    id: string;
    title: string;
    criteria: unknown[];
  } | null;
}

export interface AuditEngineInput {
  project: AuditProjectInput;
  module: {
    id: string;
    title: string;
    sections: AuditSectionInput[];
  };
  objectives: AuditObjectiveInput[];
  activities: AuditActivityInput[];
  assessments: AuditAssessmentInput[];
}

export interface AuditEngineOutput {
  findings: AuditFinding[];
  summary: string;
  counts: {
    error: number;
    warning: number;
    info: number;
    total: number;
  };
}

const MIN_INSTRUCTION_LENGTH = 20;
const MIN_ASSESSMENT_DESC_LENGTH = 20;

/**
 * RULE-001: Modul harus memiliki identitas pembelajaran.
 */
export function evaluateRule001(input: AuditEngineInput): AuditFinding[] {
  const findings: AuditFinding[] = [];
  const { project, module } = input;
  const genInfo = module.sections.find(
    (s) => s.section_type === "general_information"
  );

  const missingProjectFields: string[] = [];
  if (!project.education_level?.trim()) missingProjectFields.push("jenjang");
  if (!project.phase?.trim()) missingProjectFields.push("fase");
  if (!project.grade?.trim()) missingProjectFields.push("kelas");
  if (!project.subject?.trim()) missingProjectFields.push("mata pelajaran");
  if (!project.topic?.trim()) missingProjectFields.push("materi/topik");
  if (!project.allocation_minutes || project.allocation_minutes <= 0) {
    missingProjectFields.push("alokasi waktu");
  }

  const genInfoMissing =
    !genInfo ||
    genInfo.status === "empty" ||
    isSectionContentEmpty("general_information", genInfo.content);

  let genInfoCoreIncomplete = false;
  if (genInfo && genInfo.content.format === "structured") {
    const data = (genInfo.content as GeneralInformationContent).data;
    if (
      !data?.topic?.trim() ||
      !data?.subject?.trim() ||
      !data?.education_level?.trim() ||
      !data?.phase?.trim() ||
      !data?.grade?.trim() ||
      !data?.allocation_minutes ||
      data.allocation_minutes <= 0
    ) {
      genInfoCoreIncomplete = true;
    }
  }

  if (
    missingProjectFields.length > 0 ||
    genInfoMissing ||
    genInfoCoreIncomplete
  ) {
    const detail =
      missingProjectFields.length > 0
        ? `Data identitas proyek belum lengkap (${missingProjectFields.join(", ")}).`
        : "Bagian Informasi Umum pada modul ajar masih kosong atau belum melengkapi identitas inti pembelajaran.";

    findings.push({
      rule_id: "RULE-001",
      severity: "error",
      category: "completeness",
      component: "module_section",
      component_id: genInfo?.id ?? null,
      message: detail,
      recommendation:
        "Lengkapi jenjang, fase, kelas, mata pelajaran, topik, dan alokasi waktu pada bagian Informasi Umum di Module Builder.",
      status: "open",
    });
  }

  return findings;
}

/**
 * RULE-002: Modul harus memiliki tujuan pembelajaran.
 */
export function evaluateRule002(input: AuditEngineInput): AuditFinding[] {
  const findings: AuditFinding[] = [];
  const { project, module, objectives } = input;
  const tpSection = module.sections.find(
    (s) => s.section_type === "learning_objectives"
  );

  if (objectives.length === 0) {
    findings.push({
      rule_id: "RULE-002",
      severity: "error",
      category: "completeness",
      component: "project",
      component_id: project.id,
      message:
        "Proyek belum memiliki Tujuan Pembelajaran (TP) yang terhubung ke Capaian Pembelajaran.",
      recommendation:
        "Tambahkan minimal satu Tujuan Pembelajaran (TP) di Curriculum Hub sebelum menyusun aktivitas dan asesmen.",
      status: "open",
    });
    return findings;
  }

  const tpSectionEmpty =
    !tpSection ||
    tpSection.status === "empty" ||
    isSectionContentEmpty("learning_objectives", tpSection.content);

  if (tpSectionEmpty) {
    findings.push({
      rule_id: "RULE-002",
      severity: "warning",
      category: "completeness",
      component: "module_section",
      component_id: tpSection?.id ?? null,
      message:
        "Bagian Tujuan Pembelajaran di dalam modul ajar masih kosong meskipun proyek sudah memiliki daftar TP.",
      recommendation:
        "Tuliskan atau generate uraian Tujuan Pembelajaran pada bagian Tujuan Pembelajaran di Module Builder agar muncul di dokumen ekspor.",
      status: "open",
    });
  }

  return findings;
}

/**
 * RULE-003: Setiap TP harus memiliki aktivitas pembelajaran yang relevan.
 */
export function evaluateRule003(input: AuditEngineInput): AuditFinding[] {
  const findings: AuditFinding[] = [];
  const mappedObjectiveIds = new Set<string>();

  for (const activity of input.activities) {
    for (const objId of activity.objective_ids) {
      mappedObjectiveIds.add(objId);
    }
  }

  for (const tp of input.objectives) {
    if (!mappedObjectiveIds.has(tp.id)) {
      findings.push({
        rule_id: "RULE-003",
        severity: "warning",
        category: "alignment",
        component: "learning_objective",
        component_id: tp.id,
        message: `TP ${tp.code} ("${tp.description}") belum memiliki aktivitas pembelajaran terkait.`,
        recommendation:
          "Tambahkan aktivitas baru atau petakan TP ini ke aktivitas yang sudah ada di Learning Designer.",
        status: "open",
      });
    }
  }

  return findings;
}

/**
 * RULE-004: Setiap TP harus memiliki bentuk asesmen yang sesuai.
 */
export function evaluateRule004(input: AuditEngineInput): AuditFinding[] {
  const findings: AuditFinding[] = [];
  const assessedObjectiveIds = new Set<string>();

  for (const assessment of input.assessments) {
    for (const item of assessment.items) {
      for (const objId of item.objective_ids) {
        assessedObjectiveIds.add(objId);
      }
    }
  }

  for (const tp of input.objectives) {
    if (!assessedObjectiveIds.has(tp.id)) {
      findings.push({
        rule_id: "RULE-004",
        severity: "warning",
        category: "alignment",
        component: "learning_objective",
        component_id: tp.id,
        message: `TP ${tp.code} ("${tp.description}") belum memiliki butir asesmen yang mengukurnya.`,
        recommendation:
          "Buat atau petakan minimal satu butir soal di Assessment Lab untuk mengukur ketercapaian TP ini.",
        status: "open",
      });
    }
  }

  return findings;
}

/**
 * RULE-005: Total durasi aktivitas tidak boleh melebihi alokasi waktu tanpa peringatan.
 */
export function evaluateRule005(input: AuditEngineInput): AuditFinding[] {
  const findings: AuditFinding[] = [];
  const { project, activities } = input;

  if (activities.length === 0) {
    return findings;
  }

  const totalDuration = activities.reduce(
    (sum, act) => sum + (Number(act.duration_minutes) || 0),
    0
  );
  const allocation = Number(project.allocation_minutes) || 0;

  if (allocation > 0 && totalDuration > allocation) {
    const excess = totalDuration - allocation;
    findings.push({
      rule_id: "RULE-005",
      severity: "warning",
      category: "time_allocation",
      component: "activity",
      component_id: null,
      message: `Total durasi aktivitas (${totalDuration} menit) melebihi alokasi waktu proyek (${allocation} menit) sebesar ${excess} menit.`,
      recommendation:
        "Kurangi durasi pada beberapa langkah aktivitas di Learning Designer atau perbarui alokasi waktu proyek.",
      status: "open",
    });
  } else if (totalDuration === 0) {
    findings.push({
      rule_id: "RULE-005",
      severity: "warning",
      category: "time_allocation",
      component: "activity",
      component_id: null,
      message:
        "Seluruh aktivitas pembelajaran memiliki durasi 0 menit sehingga alokasi waktu belum terencana.",
      recommendation:
        "Tetapkan estimasi durasi (dalam menit) untuk setiap aktivitas pembukaan, inti, dan penutup di Learning Designer.",
      status: "open",
    });
  } else if (allocation > 0 && totalDuration < allocation * 0.5) {
    const remaining = allocation - totalDuration;
    findings.push({
      rule_id: "RULE-005",
      severity: "info",
      category: "time_allocation",
      component: "activity",
      component_id: null,
      message: `Total durasi aktivitas (${totalDuration} menit) masih jauh di bawah alokasi waktu (${allocation} menit); tersisa ${remaining} menit.`,
      recommendation:
        "Tinjau kembali apakah aktivitas inti, diskusi, atau asesmen formatif perlu ditambah agar waktu belajar termanfaatkan optimal.",
      status: "open",
    });
  }

  return findings;
}

/**
 * RULE-006: Setiap asesmen harus memiliki instrumen atau deskripsi penilaian.
 */
export function evaluateRule006(input: AuditEngineInput): AuditFinding[] {
  const findings: AuditFinding[] = [];

  if (input.assessments.length === 0) {
    findings.push({
      rule_id: "RULE-006",
      severity: "warning",
      category: "assessment",
      component: "assessment",
      component_id: null,
      message:
        "Modul ajar belum memiliki instrumen asesmen terstruktur di Assessment Lab.",
      recommendation:
        "Tambahkan minimal satu asesmen (diagnostik, formatif, atau sumatif) beserta butir soal atau rubrik di Assessment Lab.",
      status: "open",
    });
    return findings;
  }

  for (const assessment of input.assessments) {
    const hasItems = assessment.items.length > 0;
    const hasRubric =
      Boolean(assessment.rubric) &&
      Array.isArray(assessment.rubric?.criteria) &&
      assessment.rubric.criteria.length > 0;
    const hasAdequateDescription =
      (assessment.description?.trim().length ?? 0) >=
      MIN_ASSESSMENT_DESC_LENGTH;

    if (!hasItems && !hasRubric && !hasAdequateDescription) {
      findings.push({
        rule_id: "RULE-006",
        severity: "error",
        category: "assessment",
        component: "assessment",
        component_id: assessment.id,
        message: `Asesmen "${assessment.title}" belum memiliki butir soal, rubrik penilaian, maupun deskripsi teknik penilaian yang memadai.`,
        recommendation:
          "Tambahkan minimal satu butir soal, susun rubrik penilaian, atau lengkapi deskripsi asesmen (minimal 20 karakter) di Assessment Lab.",
        status: "open",
      });
    }
  }

  return findings;
}

/**
 * RULE-007: Aktivitas harus memiliki instruksi yang cukup jelas.
 */
export function evaluateRule007(input: AuditEngineInput): AuditFinding[] {
  const findings: AuditFinding[] = [];

  for (const activity of input.activities) {
    const trimmed = (activity.instructions ?? "").trim();
    if (trimmed.length < MIN_INSTRUCTION_LENGTH) {
      findings.push({
        rule_id: "RULE-007",
        severity: "warning",
        category: "clarity",
        component: "activity",
        component_id: activity.id,
        message:
          trimmed.length === 0
            ? `Aktivitas "${activity.title}" belum memiliki instruksi pelaksanaan.`
            : `Instruksi pada aktivitas "${activity.title}" terlalu singkat (${trimmed.length} karakter) sehingga berisiko kurang jelas saat dilaksanakan di kelas.`,
        recommendation:
          "Uraikan langkah pelaksanaan guru dan peserta didik secara konkret (minimal 20 karakter) pada aktivitas ini di Learning Designer.",
        status: "open",
      });
    }
  }

  return findings;
}

export function buildAuditSummary(findings: AuditFinding[]): {
  summary: string;
  counts: { error: number; warning: number; info: number; total: number };
} {
  let errorCount = 0;
  let warningCount = 0;
  let infoCount = 0;

  for (const f of findings) {
    if (f.severity === "error") errorCount += 1;
    else if (f.severity === "warning") warningCount += 1;
    else infoCount += 1;
  }

  const total = findings.length;
  let summary: string;

  if (total === 0) {
    summary =
      "Audit selesai tanpa temuan. Seluruh 7 aturan dasar kelengkapan dan keselarasan modul ajar terpenuhi.";
  } else if (errorCount > 0) {
    summary = `Ditemukan ${errorCount} error, ${warningCount} peringatan, dan ${infoCount} info dari pemeriksaan 7 aturan dasar. Prioritaskan perbaikan temuan berstatus Error terlebih dahulu sebelum mengekspor dokumen.`;
  } else {
    summary = `Tidak ditemukan error kritis, namun terdapat ${warningCount} peringatan dan ${infoCount} info yang disarankan untuk ditinjau agar keselarasan TP, aktivitas, dan asesmen lebih optimal.`;
  }

  return {
    summary,
    counts: {
      error: errorCount,
      warning: warningCount,
      info: infoCount,
      total,
    },
  };
}

export function runRuleBasedAuditEngine(
  input: AuditEngineInput
): AuditEngineOutput {
  const findings: AuditFinding[] = [
    ...evaluateRule001(input),
    ...evaluateRule002(input),
    ...evaluateRule003(input),
    ...evaluateRule004(input),
    ...evaluateRule005(input),
    ...evaluateRule006(input),
    ...evaluateRule007(input),
  ];

  const { summary, counts } = buildAuditSummary(findings);

  return {
    findings,
    summary,
    counts,
  };
}
