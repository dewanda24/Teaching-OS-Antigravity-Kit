import { z } from "zod";

export const MODULE_STATUSES = ["draft", "in_review", "approved"] as const;
export type ModuleStatus = (typeof MODULE_STATUSES)[number];

export const MODULE_STATUS_LABELS: Record<ModuleStatus, string> = {
  draft: "Draft",
  in_review: "Ditinjau",
  approved: "Disetujui",
};

export const SECTION_STATUSES = ["empty", "draft", "approved"] as const;
export type SectionStatus = (typeof SECTION_STATUSES)[number];

export const SECTION_STATUS_LABELS: Record<SectionStatus, string> = {
  empty: "Kosong",
  draft: "Draft",
  approved: "Disetujui",
};

/**
 * 12 jenis section modul ajar sesuai ARCHITECTURE.md D13 & DATABASE.md.
 */
export const SECTION_TYPES = [
  "general_information",
  "initial_competence",
  "profile_dimensions",
  "learning_objectives",
  "meaningful_understanding",
  "trigger_questions",
  "learning_material",
  "learning_activities",
  "assessment",
  "enrichment",
  "reflection",
  "references",
] as const;

export type SectionType = (typeof SECTION_TYPES)[number];

export interface SectionDefinition {
  type: SectionType;
  title: string;
  format: "tiptap" | "structured";
  sequenceNumber: number;
  description: string;
  placeholder: string;
}

export const SECTION_DEFINITIONS: readonly SectionDefinition[] = [
  {
    type: "general_information",
    title: "Informasi Umum",
    format: "structured",
    sequenceNumber: 1,
    description:
      "Identitas penyusun, sekolah, jenjang/fase/kelas, alokasi waktu, model pembelajaran, dan sarana.",
    placeholder: "",
  },
  {
    type: "initial_competence",
    title: "Kompetensi Awal",
    format: "tiptap",
    sequenceNumber: 2,
    description:
      "Pengetahuan atau keterampilan prasyarat yang perlu dimiliki peserta didik sebelum mempelajari topik ini.",
    placeholder:
      "Tuliskan kompetensi awal yang diharapkan sudah dikuasai peserta didik...",
  },
  {
    type: "profile_dimensions",
    title: "Dimensi Profil Lulusan",
    format: "structured",
    sequenceNumber: 3,
    description:
      "Pilih dimensi profil lulusan relevan sesuai dokumen CP Informatika (8 dimensi).",
    placeholder: "",
  },
  {
    type: "learning_objectives",
    title: "Tujuan Pembelajaran",
    format: "tiptap",
    sequenceNumber: 4,
    description:
      "Rumusan tujuan pembelajaran terukur yang selaras dengan TP proyek dan CP acuan.",
    placeholder:
      "Uraikan tujuan pembelajaran dan kriteria ketercapaiannya...",
  },
  {
    type: "meaningful_understanding",
    title: "Pemahaman Bermakna",
    format: "tiptap",
    sequenceNumber: 5,
    description:
      "Manfaat kontekstual yang diperoleh peserta didik setelah mempelajari materi ini.",
    placeholder:
      "Jelaskan makna penting materi ini bagi kehidupan sehari-hari dan komputasi...",
  },
  {
    type: "trigger_questions",
    title: "Pertanyaan Pemantik",
    format: "structured",
    sequenceNumber: 6,
    description:
      "Pertanyaan terbuka untuk menumbuhkan rasa ingin tahu dan mengaitkan pengalaman awal peserta didik.",
    placeholder: "",
  },
  {
    type: "learning_material",
    title: "Materi Pembelajaran",
    format: "tiptap",
    sequenceNumber: 7,
    description:
      "Ringkasan konsep inti, contoh kode/pseudocode, dan analogi materi Informatika.",
    placeholder:
      "Tuliskan uraian konsep inti, contoh kasus, atau pseudocode...",
  },
  {
    type: "learning_activities",
    title: "Langkah Pembelajaran",
    format: "tiptap",
    sequenceNumber: 8,
    description:
      "Rangkaian kegiatan pendahuluan, inti, dan penutup sesuai model pembelajaran dan alokasi waktu.",
    placeholder:
      "Susun langkah kegiatan pendahuluan, inti, dan penutup beserta estimasi waktu...",
  },
  {
    type: "assessment",
    title: "Asesmen",
    format: "tiptap",
    sequenceNumber: 9,
    description:
      "Rencana asesmen diagnostik, formatif, dan sumatif beserta indikator ketercapaian.",
    placeholder:
      "Uraikan bentuk asesmen, teknik penilaian, dan kriteria ketercapaian...",
  },
  {
    type: "enrichment",
    title: "Pengayaan & Remedial",
    format: "tiptap",
    sequenceNumber: 10,
    description:
      "Tindak lanjut untuk peserta didik yang telah melampaui maupun yang memerlukan pendampingan.",
    placeholder:
      "Tuliskan strategi pengayaan bagi yang cepat memahami dan remedial bagi yang butuh bantuan...",
  },
  {
    type: "reflection",
    title: "Refleksi Guru & Peserta Didik",
    format: "tiptap",
    sequenceNumber: 11,
    description:
      "Pertanyaan refleksi untuk guru dan peserta didik setelah pelaksanaan pembelajaran.",
    placeholder:
      "Tuliskan daftar pertanyaan refleksi untuk guru dan peserta didik...",
  },
  {
    type: "references",
    title: "Sumber Belajar & Referensi",
    format: "structured",
    sequenceNumber: 12,
    description:
      "Daftar referensi kurikulum dan sumber belajar yang terverifikasi oleh guru.",
    placeholder: "",
  },
] as const;

export const SECTION_DEFINITION_MAP = new Map<SectionType, SectionDefinition>(
  SECTION_DEFINITIONS.map((def) => [def.type, def])
);

/**
 * 8 Dimensi Profil Lulusan sesuai docs/curriculum/INFORMATIKA-CP.md (SK BSKAP 046/H/KR/2025).
 */
export const GRADUATE_PROFILE_DIMENSIONS = [
  "Keimanan dan Ketakwaan terhadap Tuhan YME",
  "Kewargaan",
  "Penalaran Kritis",
  "Kreativitas",
  "Kolaborasi",
  "Kemandirian",
  "Kesehatan",
  "Komunikasi",
] as const;

export type GraduateProfileDimension =
  (typeof GRADUATE_PROFILE_DIMENSIONS)[number];

// ============================================================================
// Content Schemas per section_type (format: "tiptap" vs "structured")
// ============================================================================

export const tiptapDocSchema = z.object({
  type: z.literal("doc"),
  content: z.array(z.record(z.string(), z.unknown())).optional(),
});

export const tiptapSectionContentSchema = z.object({
  format: z.literal("tiptap"),
  doc: tiptapDocSchema,
});

export const generalInformationContentSchema = z.object({
  format: z.literal("structured"),
  data: z.object({
    author_name: z.string().trim().max(160).default(""),
    school_name: z.string().trim().max(160).default(""),
    academic_year: z.string().trim().max(40).default(""),
    education_level: z.string().trim().max(20).default("SMA"),
    phase: z.string().trim().max(10).default("E"),
    grade: z.string().trim().max(20).default("X"),
    subject: z.string().trim().max(80).default("Informatika"),
    topic: z.string().trim().max(200).default(""),
    allocation_minutes: z.number().int().min(0).max(10000).default(90),
    learning_model: z.string().trim().max(160).default(""),
    facilities: z.string().trim().max(2000).default(""),
  }),
});

export const profileDimensionsContentSchema = z.object({
  format: z.literal("structured"),
  data: z.object({
    dimensions: z.array(z.enum(GRADUATE_PROFILE_DIMENSIONS)).default([]),
    notes: z.string().trim().max(1500).default(""),
  }),
});

export const triggerQuestionsContentSchema = z.object({
  format: z.literal("structured"),
  data: z.object({
    questions: z.array(z.string().trim().max(500)).max(20).default([]),
  }),
});

export const referenceItemSchema = z.object({
  title: z.string().trim().min(1, "Judul referensi wajib diisi.").max(200),
  source: z.string().trim().min(1, "Sumber referensi wajib diisi.").max(200),
  url: z
    .string()
    .trim()
    .max(500)
    .refine(
      (v) => v.length === 0 || v.startsWith("http://") || v.startsWith("https://"),
      "URL harus diawali http:// atau https://."
    )
    .optional()
    .default(""),
  page_or_section: z.string().trim().max(120).optional().default(""),
  curriculum_reference_id: z.string().uuid().nullable().optional().default(null),
  verified_by_teacher: z.boolean().default(true),
});

export const referencesContentSchema = z.object({
  format: z.literal("structured"),
  data: z.object({
    items: z.array(referenceItemSchema).max(50).default([]),
  }),
});

export type TiptapSectionContent = z.infer<typeof tiptapSectionContentSchema>;
export type GeneralInformationContent = z.infer<
  typeof generalInformationContentSchema
>;
export type ProfileDimensionsContent = z.infer<
  typeof profileDimensionsContentSchema
>;
export type TriggerQuestionsContent = z.infer<
  typeof triggerQuestionsContentSchema
>;
export type ReferenceItem = z.infer<typeof referenceItemSchema>;
export type ReferencesContent = z.infer<typeof referencesContentSchema>;

export type SectionContent =
  | TiptapSectionContent
  | GeneralInformationContent
  | ProfileDimensionsContent
  | TriggerQuestionsContent
  | ReferencesContent;

export const SECTION_CONTENT_SCHEMAS: Record<SectionType, z.ZodTypeAny> = {
  general_information: generalInformationContentSchema,
  initial_competence: tiptapSectionContentSchema,
  profile_dimensions: profileDimensionsContentSchema,
  learning_objectives: tiptapSectionContentSchema,
  meaningful_understanding: tiptapSectionContentSchema,
  trigger_questions: triggerQuestionsContentSchema,
  learning_material: tiptapSectionContentSchema,
  learning_activities: tiptapSectionContentSchema,
  assessment: tiptapSectionContentSchema,
  enrichment: tiptapSectionContentSchema,
  reflection: tiptapSectionContentSchema,
  references: referencesContentSchema,
};

export function validateSectionContent(
  sectionType: SectionType,
  content: unknown
) {
  const schema = SECTION_CONTENT_SCHEMAS[sectionType];
  return schema.safeParse(content);
}

export interface DefaultSectionContext {
  authorName?: string | null;
  schoolName?: string | null;
  educationLevel?: string;
  phase?: string;
  grade?: string;
  subject?: string;
  topic?: string;
  allocationMinutes?: number;
  learningModel?: string | null;
  facilities?: string | null;
}

export function createDefaultSectionContent(
  sectionType: SectionType,
  ctx?: DefaultSectionContext
): SectionContent {
  switch (sectionType) {
    case "general_information":
      return {
        format: "structured",
        data: {
          author_name: ctx?.authorName ?? "",
          school_name: ctx?.schoolName ?? "",
          academic_year: "",
          education_level: ctx?.educationLevel ?? "SMA",
          phase: ctx?.phase ?? "E",
          grade: ctx?.grade ?? "X",
          subject: ctx?.subject ?? "Informatika",
          topic: ctx?.topic ?? "",
          allocation_minutes: ctx?.allocationMinutes ?? 90,
          learning_model: ctx?.learningModel ?? "",
          facilities: ctx?.facilities ?? "",
        },
      };
    case "profile_dimensions":
      return {
        format: "structured",
        data: {
          dimensions: [],
          notes: "",
        },
      };
    case "trigger_questions":
      return {
        format: "structured",
        data: {
          questions: [],
        },
      };
    case "references":
      return {
        format: "structured",
        data: {
          items: [],
        },
      };
    default:
      return {
        format: "tiptap",
        doc: {
          type: "doc",
          content: [{ type: "paragraph" }],
        },
      };
  }
}

export function extractTiptapPlainText(node: unknown): string {
  if (!node || typeof node !== "object") return "";
  const record = node as Record<string, unknown>;
  const parts: string[] = [];
  if (typeof record.text === "string") {
    parts.push(record.text);
  }
  if (Array.isArray(record.content)) {
    for (const child of record.content) {
      parts.push(extractTiptapPlainText(child));
    }
  }
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

export function isSectionContentEmpty(
  sectionType: SectionType,
  content: SectionContent
): boolean {
  if (content.format === "tiptap") {
    return extractTiptapPlainText(content.doc).length === 0;
  }

  switch (sectionType) {
    case "general_information": {
      const data = (content as GeneralInformationContent).data;
      return !data.topic && !data.author_name && !data.school_name;
    }
    case "profile_dimensions": {
      const data = (content as ProfileDimensionsContent).data;
      return data.dimensions.length === 0 && data.notes.trim().length === 0;
    }
    case "trigger_questions": {
      const data = (content as TriggerQuestionsContent).data;
      return data.questions.filter((q) => q.trim().length > 0).length === 0;
    }
    case "references": {
      const data = (content as ReferencesContent).data;
      return data.items.length === 0;
    }
    default:
      return true;
  }
}

// ============================================================================
// API Payload Schemas
// ============================================================================

export const createModuleSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Judul modul minimal 3 karakter.")
    .max(200, "Judul modul maksimal 200 karakter."),
});

export const updateModuleSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, "Judul modul minimal 3 karakter.")
      .max(200, "Judul modul maksimal 200 karakter.")
      .optional(),
    status: z.enum(MODULE_STATUSES).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu kolom modul harus diubah.",
  });

export const createModuleSectionSchema = z.object({
  section_type: z.enum(SECTION_TYPES),
  title: z.string().trim().min(2).max(160).optional(),
  content: z.unknown().optional(),
  status: z.enum(SECTION_STATUSES).optional(),
});

export const updateModuleSectionSchema = z
  .object({
    title: z.string().trim().min(2).max(160).optional(),
    content: z.unknown().optional(),
    status: z.enum(SECTION_STATUSES).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu kolom section harus diubah.",
  });

export const createModuleVersionSchema = z.object({
  label: z
    .string()
    .trim()
    .max(120, "Label versi maksimal 120 karakter.")
    .optional(),
});

export type CreateModuleInput = z.infer<typeof createModuleSchema>;
export type UpdateModuleInput = z.infer<typeof updateModuleSchema>;
export type CreateModuleVersionInput = z.infer<
  typeof createModuleVersionSchema
>;
