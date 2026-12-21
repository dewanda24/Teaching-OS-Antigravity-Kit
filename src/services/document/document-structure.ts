import type {
  GeneralInformationContent,
  ProfileDimensionsContent,
  ReferencesContent,
  SectionContent,
  SectionStatus,
  SectionType,
  TriggerQuestionsContent,
} from "@/schemas/module";
import {
  ASSESSMENT_TYPE_LABELS,
  QUESTION_TYPE_LABELS,
} from "@/schemas/assessment";
import { ACTIVITY_STAGE_LABELS } from "@/schemas/activity";

/**
 * Representasi struktur dokumen ajar yang NETRAL (terpisah dari data mentah DB,
 * konfigurasi template, dan proses rendering DOCX/PDF).
 */
export type DocumentBlock =
  | { type: "heading"; level: 2 | 3; text: string }
  | { type: "paragraph"; text: string }
  | { type: "bullet_list"; items: string[] }
  | { type: "numbered_list"; items: string[] }
  | { type: "code"; text: string }
  | { type: "table"; headers: string[]; rows: string[][] };

export interface DocumentSchoolIdentity {
  school_name: string;
  school_address: string;
  teacher_name: string;
  teacher_nip: string;
  principal_name: string;
  school_logo_path: string | null;
}

export interface DocumentMetadata {
  project_name: string;
  module_title: string;
  module_version: number;
  education_level: string;
  phase: string;
  grade: string;
  subject: string;
  topic: string;
  allocation_minutes: number;
  learning_model: string;
  facilities: string;
  generated_at: string;
}

export interface DocumentSectionItem {
  section_type: SectionType;
  title: string;
  status: SectionStatus;
  blocks: DocumentBlock[];
}

export interface DocumentObjectiveItem {
  code: string;
  description: string;
}

export interface DocumentActivityItem {
  sequence_number: number;
  stage_label: string;
  title: string;
  instructions: string;
  duration_minutes: number;
  method: string;
  media_resources: string;
  tp_codes: string[];
}

export interface DocumentAssessmentItem {
  title: string;
  assessment_type_label: string;
  description: string;
  total_score: number;
  questions: Array<{
    sequence_number: number;
    question_type_label: string;
    question: string;
    options: string[];
    answer_key: string;
    explanation: string;
    score: number;
    tp_codes: string[];
  }>;
  rubric: {
    title: string;
    criteria: Array<{
      name: string;
      weight: string;
      levels: string[];
    }>;
  } | null;
}

export interface TeachingModuleDocument {
  school: DocumentSchoolIdentity;
  metadata: DocumentMetadata;
  objectives: DocumentObjectiveItem[];
  sections: DocumentSectionItem[];
  activities: DocumentActivityItem[];
  total_activity_minutes: number;
  assessments: DocumentAssessmentItem[];
}

function extractInlineText(node: unknown): string {
  if (!node || typeof node !== "object") return "";
  const rec = node as Record<string, unknown>;
  if (typeof rec.text === "string") return rec.text;
  if (Array.isArray(rec.content)) {
    return rec.content.map(extractInlineText).join("");
  }
  return "";
}

function extractListItemTexts(listNode: Record<string, unknown>): string[] {
  if (!Array.isArray(listNode.content)) return [];
  const items: string[] = [];
  for (const child of listNode.content) {
    if (!child || typeof child !== "object") continue;
    const text = extractInlineText(child).replace(/\s+/g, " ").trim();
    if (text.length > 0) items.push(text);
  }
  return items;
}

export function tiptapContentToBlocks(doc: unknown): DocumentBlock[] {
  if (!doc || typeof doc !== "object") return [];
  const root = doc as Record<string, unknown>;
  if (!Array.isArray(root.content)) return [];

  const blocks: DocumentBlock[] = [];
  for (const rawNode of root.content) {
    if (!rawNode || typeof rawNode !== "object") continue;
    const node = rawNode as Record<string, unknown>;
    const type = String(node.type ?? "");

    if (type === "heading") {
      const attrs = (node.attrs ?? {}) as Record<string, unknown>;
      const rawLevel = Number(attrs.level ?? 2);
      const level: 2 | 3 = rawLevel >= 3 ? 3 : 2;
      const text = extractInlineText(node).trim();
      if (text) blocks.push({ type: "heading", level, text });
    } else if (type === "paragraph") {
      const text = extractInlineText(node).trim();
      if (text) blocks.push({ type: "paragraph", text });
    } else if (type === "bulletList") {
      const items = extractListItemTexts(node);
      if (items.length > 0) blocks.push({ type: "bullet_list", items });
    } else if (type === "orderedList") {
      const items = extractListItemTexts(node);
      if (items.length > 0) blocks.push({ type: "numbered_list", items });
    } else if (type === "codeBlock") {
      const text = extractInlineText(node).replace(/\r\n/g, "\n").trim();
      if (text) blocks.push({ type: "code", text });
    } else if (type === "blockquote") {
      const text = extractInlineText(node).trim();
      if (text) blocks.push({ type: "paragraph", text: `> ${text}` });
    } else {
      const fallback = extractInlineText(node).trim();
      if (fallback) blocks.push({ type: "paragraph", text: fallback });
    }
  }

  return blocks;
}

export function sectionContentToBlocks(
  sectionType: SectionType,
  content: SectionContent
): DocumentBlock[] {
  if (content.format === "tiptap") {
    return tiptapContentToBlocks(content.doc);
  }

  switch (sectionType) {
    case "general_information": {
      const d = (content as GeneralInformationContent).data;
      return [
        {
          type: "table",
          headers: ["Komponen", "Keterangan"],
          rows: [
            ["Penyusun", d.author_name || "-"],
            ["Satuan Pendidikan", d.school_name || "-"],
            ["Tahun Ajaran", d.academic_year || "-"],
            ["Jenjang / Fase / Kelas", `${d.education_level} / Fase ${d.phase} / Kelas ${d.grade}`],
            ["Mata Pelajaran", d.subject || "-"],
            ["Topik / Materi", d.topic || "-"],
            ["Alokasi Waktu", `${d.allocation_minutes} menit`],
            ["Model Pembelajaran", d.learning_model || "-"],
            ["Sarana & Prasarana", d.facilities || "-"],
          ],
        },
      ];
    }
    case "profile_dimensions": {
      const d = (content as ProfileDimensionsContent).data;
      const blocks: DocumentBlock[] = [];
      if (d.dimensions.length > 0) {
        blocks.push({ type: "bullet_list", items: d.dimensions });
      }
      if (d.notes.trim()) {
        blocks.push({ type: "paragraph", text: d.notes.trim() });
      }
      return blocks;
    }
    case "trigger_questions": {
      const d = (content as TriggerQuestionsContent).data;
      const items = d.questions.map((q) => q.trim()).filter(Boolean);
      return items.length > 0 ? [{ type: "numbered_list", items }] : [];
    }
    case "references": {
      const d = (content as ReferencesContent).data;
      const items = d.items.map((item) => {
        const parts = [item.title, item.source];
        if (item.page_or_section) parts.push(`(${item.page_or_section})`);
        if (item.url) parts.push(`— ${item.url}`);
        return parts.filter(Boolean).join(" | ");
      });
      return items.length > 0 ? [{ type: "bullet_list", items }] : [];
    }
    default:
      return [];
  }
}

export interface BuildDocumentStructureInput {
  profile: {
    full_name?: string | null;
    institution?: string | null;
    school_name?: string | null;
    school_address?: string | null;
    teacher_nip?: string | null;
    principal_name?: string | null;
    school_logo_path?: string | null;
  } | null;
  project: {
    name: string;
    education_level: string;
    phase: string;
    grade: string;
    subject: string;
    topic: string;
    allocation_minutes: number;
    learning_model?: string | null;
    facilities?: string | null;
  };
  module: {
    title: string;
    version_number: number;
    sections: Array<{
      section_type: SectionType;
      title: string;
      status: SectionStatus;
      content: SectionContent;
      sequence_number: number;
    }>;
  };
  objectives: Array<{
    id: string;
    code: string;
    description: string;
  }>;
  activities: Array<{
    sequence_number: number;
    stage: keyof typeof ACTIVITY_STAGE_LABELS;
    title: string;
    instructions: string;
    duration_minutes: number;
    method?: string | null;
    media_resources?: string | null;
    objective_ids: string[];
  }>;
  assessments: Array<{
    title: string;
    assessment_type: keyof typeof ASSESSMENT_TYPE_LABELS;
    description: string | null;
    total_score: number;
    items: Array<{
      sequence_number: number;
      question_type: keyof typeof QUESTION_TYPE_LABELS;
      question: string;
      options: string[] | null;
      answer_key: string;
      explanation: string;
      score: number;
      objective_ids: string[];
    }>;
    rubric: {
      title: string;
      criteria: Array<{
        name: string;
        weight?: number;
        levels: Array<{ label: string; descriptor: string; score: number }>;
      }>;
    } | null;
  }>;
  generatedAt?: string;
}

export function buildTeachingModuleDocument(
  input: BuildDocumentStructureInput
): TeachingModuleDocument {
  const tpIdToCode = new Map(input.objectives.map((o) => [o.id, o.code]));

  const sortedSections = [...input.module.sections].sort(
    (a, b) => a.sequence_number - b.sequence_number
  );

  const sections: DocumentSectionItem[] = sortedSections.map((sec) => ({
    section_type: sec.section_type,
    title: sec.title,
    status: sec.status,
    blocks: sectionContentToBlocks(sec.section_type, sec.content),
  }));

  const activities: DocumentActivityItem[] = [...input.activities]
    .sort((a, b) => a.sequence_number - b.sequence_number)
    .map((act) => ({
      sequence_number: act.sequence_number,
      stage_label: ACTIVITY_STAGE_LABELS[act.stage] ?? act.stage,
      title: act.title,
      instructions: act.instructions || "-",
      duration_minutes: Number(act.duration_minutes) || 0,
      method: act.method ?? "-",
      media_resources: act.media_resources ?? "-",
      tp_codes: act.objective_ids
        .map((id) => tpIdToCode.get(id))
        .filter((c): c is string => Boolean(c)),
    }));

  const totalActivityMinutes = activities.reduce(
    (sum, act) => sum + act.duration_minutes,
    0
  );

  const assessments: DocumentAssessmentItem[] = input.assessments.map((asm) => ({
    title: asm.title,
    assessment_type_label:
      ASSESSMENT_TYPE_LABELS[asm.assessment_type] ?? asm.assessment_type,
    description: asm.description ?? "",
    total_score: Number(asm.total_score) || 0,
    questions: [...asm.items]
      .sort((a, b) => a.sequence_number - b.sequence_number)
      .map((item) => ({
        sequence_number: item.sequence_number,
        question_type_label:
          QUESTION_TYPE_LABELS[item.question_type] ?? item.question_type,
        question: item.question,
        options: Array.isArray(item.options) ? item.options : [],
        answer_key: item.answer_key,
        explanation: item.explanation,
        score: Number(item.score) || 0,
        tp_codes: item.objective_ids
          .map((id) => tpIdToCode.get(id))
          .filter((c): c is string => Boolean(c)),
      })),
    rubric: asm.rubric
      ? {
          title: asm.rubric.title,
          criteria: asm.rubric.criteria.map((c) => ({
            name: c.name,
            weight: c.weight !== undefined ? `${c.weight}%` : "-",
            levels: c.levels.map(
              (l) => `${l.label} (${l.score}): ${l.descriptor}`
            ),
          })),
        }
      : null,
  }));

  return {
    school: {
      school_name:
        input.profile?.school_name || input.profile?.institution || "",
      school_address: input.profile?.school_address || "",
      teacher_name: input.profile?.full_name || "",
      teacher_nip: input.profile?.teacher_nip || "",
      principal_name: input.profile?.principal_name || "",
      school_logo_path: input.profile?.school_logo_path ?? null,
    },
    metadata: {
      project_name: input.project.name,
      module_title: input.module.title,
      module_version: input.module.version_number,
      education_level: input.project.education_level,
      phase: input.project.phase,
      grade: input.project.grade,
      subject: input.project.subject,
      topic: input.project.topic,
      allocation_minutes: input.project.allocation_minutes,
      learning_model: input.project.learning_model || "-",
      facilities: input.project.facilities || "-",
      generated_at: input.generatedAt ?? new Date().toISOString(),
    },
    objectives: input.objectives.map((o) => ({
      code: o.code,
      description: o.description,
    })),
    sections,
    activities,
    total_activity_minutes: totalActivityMinutes,
    assessments,
  };
}
