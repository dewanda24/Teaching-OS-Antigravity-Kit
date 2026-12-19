import { z } from "zod";
import { PHASES } from "@/lib/constants/learning";

export const REFERENCE_TYPES = [
  "regulation",
  "curriculum_document",
  "guideline",
  "other",
] as const;

export type ReferenceType = (typeof REFERENCE_TYPES)[number];

export const REFERENCE_TYPE_LABELS: Record<ReferenceType, string> = {
  regulation: "Regulasi Resmi",
  curriculum_document: "Dokumen Kurikulum",
  guideline: "Panduan Pembelajaran",
  other: "Lainnya",
};

export const APPROVAL_STATUSES = ["draft", "approved"] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];

export const uuidSchema = z.string().uuid("ID tidak valid.");

const optionalTrimmed = (maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength, `Maksimal ${maxLength} karakter.`)
    .optional();

const optionalUrl = z
  .string()
  .trim()
  .max(500, "URL maksimal 500 karakter.")
  .refine(
    (value) =>
      value.length === 0 ||
      value.startsWith("https://") ||
      value.startsWith("http://"),
    "URL harus diawali http:// atau https://."
  )
  .optional();

export const createCurriculumVersionSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "Nama kurikulum minimal 3 karakter.")
    .max(160, "Nama kurikulum maksimal 160 karakter."),
  version: z
    .string()
    .trim()
    .min(1, "Versi kurikulum wajib diisi.")
    .max(80, "Versi kurikulum maksimal 80 karakter."),
  effective_year: z
    .number({ message: "Tahun berlaku harus berupa angka." })
    .int("Tahun berlaku harus bilangan bulat.")
    .min(2000, "Tahun minimal 2000.")
    .max(2100, "Tahun maksimal 2100.")
    .nullable()
    .optional(),
  source_name: z
    .string()
    .trim()
    .min(3, "Nama sumber/dokumen minimal 3 karakter.")
    .max(200, "Nama sumber maksimal 200 karakter."),
  source_url: optionalUrl,
});

export const createOutcomeSchema = z.object({
  subject: z
    .string()
    .trim()
    .min(2, "Mata pelajaran minimal 2 karakter.")
    .max(80, "Mata pelajaran maksimal 80 karakter."),
  phase: z.enum(PHASES, {
    message: "Fase MVP yang didukung adalah Fase E atau Fase F.",
  }),
  element: optionalTrimmed(120),
  description: z
    .string()
    .trim()
    .min(10, "Deskripsi CP minimal 10 karakter.")
    .max(5000, "Deskripsi CP maksimal 5000 karakter."),
  source_reference: optionalTrimmed(240),
});

export const updateOutcomeSchema = createOutcomeSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu kolom harus diubah.",
  });

export const createReferenceSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Judul referensi minimal 3 karakter.")
    .max(200, "Judul referensi maksimal 200 karakter."),
  reference_type: z.enum(REFERENCE_TYPES, {
    message: "Pilih jenis referensi yang valid.",
  }),
  source_name: z
    .string()
    .trim()
    .min(2, "Nama sumber minimal 2 karakter.")
    .max(200, "Nama sumber maksimal 200 karakter."),
  source_url: optionalUrl,
  page_or_section: optionalTrimmed(120),
  note: optionalTrimmed(1000),
});

export const updateReferenceSchema = createReferenceSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu kolom harus diubah.",
  });

export const createObjectiveSchema = z.object({
  learning_outcome_id: z
    .string()
    .uuid("Pilih Capaian Pembelajaran (CP) yang valid."),
  code: z
    .string()
    .trim()
    .min(2, "Kode TP minimal 2 karakter (mis. TP-1).")
    .max(40, "Kode TP maksimal 40 karakter."),
  description: z
    .string()
    .trim()
    .min(10, "Deskripsi TP minimal 10 karakter.")
    .max(2000, "Deskripsi TP maksimal 2000 karakter."),
});

export const updateObjectiveSchema = z
  .object({
    learning_outcome_id: z.string().uuid("ID CP tidak valid.").optional(),
    code: z
      .string()
      .trim()
      .min(2, "Kode TP minimal 2 karakter.")
      .max(40, "Kode TP maksimal 40 karakter.")
      .optional(),
    description: z
      .string()
      .trim()
      .min(10, "Deskripsi TP minimal 10 karakter.")
      .max(2000, "Deskripsi TP maksimal 2000 karakter.")
      .optional(),
    approval_status: z.enum(APPROVAL_STATUSES).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu kolom harus diubah.",
  });

export const reorderObjectivesSchema = z.object({
  objective_ids: z
    .array(z.string().uuid("ID TP tidak valid."))
    .min(1, "Minimal satu TP diperlukan untuk pengurutan."),
});

export const createPathwaySchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "Nama ATP minimal 3 karakter.")
    .max(160, "Nama ATP maksimal 160 karakter."),
  description: optionalTrimmed(1000),
});

export const replacePathwayItemsSchema = z.object({
  objective_ids: z.array(z.string().uuid("ID TP tidak valid.")),
});

export type CreateCurriculumVersionInput = z.infer<
  typeof createCurriculumVersionSchema
>;
export type CreateOutcomeInput = z.infer<typeof createOutcomeSchema>;
export type UpdateOutcomeInput = z.infer<typeof updateOutcomeSchema>;
export type CreateReferenceInput = z.infer<typeof createReferenceSchema>;
export type UpdateReferenceInput = z.infer<typeof updateReferenceSchema>;
export type CreateObjectiveInput = z.infer<typeof createObjectiveSchema>;
export type UpdateObjectiveInput = z.infer<typeof updateObjectiveSchema>;
export type CreatePathwayInput = z.infer<typeof createPathwaySchema>;
