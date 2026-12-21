import { z } from "zod";

export const ASSESSMENT_TYPES = [
  "diagnostic",
  "formative",
  "summative",
] as const;
export type AssessmentType = (typeof ASSESSMENT_TYPES)[number];

export const ASSESSMENT_TYPE_LABELS: Record<AssessmentType, string> = {
  diagnostic: "Diagnostik",
  formative: "Formatif",
  summative: "Sumatif",
};

export const QUESTION_TYPES = [
  "multiple_choice",
  "true_false",
  "short_answer",
  "essay",
  "practical",
  "project",
  "observation",
] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export const MVP_PRIMARY_QUESTION_TYPES = ["multiple_choice", "essay"] as const;

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  multiple_choice: "Pilihan Ganda",
  true_false: "Benar / Salah",
  short_answer: "Isian Singkat",
  essay: "Uraian",
  practical: "Praktik",
  project: "Proyek",
  observation: "Observasi",
};

export const ITEM_APPROVAL_STATUSES = ["draft", "approved"] as const;
export type ItemApprovalStatus = (typeof ITEM_APPROVAL_STATUSES)[number];

const optionalTrimmed = (maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength, `Maksimal ${maxLength} karakter.`)
    .optional();

export const createAssessmentSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Judul asesmen minimal 3 karakter.")
    .max(200, "Judul asesmen maksimal 200 karakter."),
  assessment_type: z.enum(ASSESSMENT_TYPES, {
    message: "Pilih jenis asesmen: diagnostic, formative, atau summative.",
  }),
  description: optionalTrimmed(1500),
});

export const updateAssessmentSchema = createAssessmentSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu kolom asesmen harus diubah.",
  });

export const createAssessmentItemSchema = z
  .object({
    question_type: z.enum(QUESTION_TYPES),
    question: z
      .string()
      .trim()
      .min(5, "Pertanyaan minimal 5 karakter.")
      .max(4000, "Pertanyaan maksimal 4000 karakter."),
    options: z
      .array(z.string().trim().min(1, "Opsi tidak boleh kosong.").max(500))
      .max(10)
      .nullable()
      .optional(),
    answer_key: z
      .string()
      .trim()
      .max(2000, "Kunci jawaban maksimal 2000 karakter.")
      .default(""),
    explanation: z
      .string()
      .trim()
      .max(3000, "Pembahasan maksimal 3000 karakter.")
      .default(""),
    score: z
      .number({ message: "Skor harus berupa angka." })
      .min(0, "Skor tidak boleh negatif.")
      .max(1000, "Skor maksimal 1000.")
      .default(10),
    approval_status: z.enum(ITEM_APPROVAL_STATUSES).optional(),
  })
  .refine(
    (data) =>
      data.question_type !== "multiple_choice" ||
      (Array.isArray(data.options) && data.options.length >= 2),
    {
      message: "Soal pilihan ganda wajib memiliki minimal 2 opsi jawaban.",
      path: ["options"],
    }
  );

export const updateAssessmentItemSchema = z
  .object({
    question_type: z.enum(QUESTION_TYPES).optional(),
    question: z
      .string()
      .trim()
      .min(5, "Pertanyaan minimal 5 karakter.")
      .max(4000)
      .optional(),
    options: z
      .array(z.string().trim().min(1).max(500))
      .max(10)
      .nullable()
      .optional(),
    answer_key: z.string().trim().max(2000).optional(),
    explanation: z.string().trim().max(3000).optional(),
    score: z.number().min(0).max(1000).optional(),
    approval_status: z.enum(ITEM_APPROVAL_STATUSES).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu kolom butir soal harus diubah.",
  });

export const replaceItemObjectivesSchema = z.object({
  objective_ids: z.array(z.string().uuid("ID TP tidak valid.")),
});

export const rubricLevelSchema = z.object({
  label: z.string().trim().min(1, "Label level wajib diisi.").max(80),
  descriptor: z.string().trim().min(1, "Deskriptor wajib diisi.").max(1000),
  score: z.number().min(0).max(1000),
});

export const rubricCriterionSchema = z.object({
  name: z.string().trim().min(2, "Nama kriteria wajib diisi.").max(160),
  weight: z.number().min(0).max(100).optional(),
  levels: z
    .array(rubricLevelSchema)
    .min(1, "Setiap kriteria minimal memiliki 1 level penilaian.")
    .max(6),
});

export const achievementCriterionSchema = z.object({
  label: z.string().trim().min(1).max(120),
  min_score: z.number().min(0).max(1000),
  description: z.string().trim().max(500).default(""),
});

export const upsertRubricSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Judul rubrik minimal 3 karakter.")
    .max(200, "Judul rubrik maksimal 200 karakter."),
  criteria: z.array(rubricCriterionSchema).min(1, "Minimal 1 kriteria rubrik."),
  achievement_criteria: z
    .array(achievementCriterionSchema)
    .max(10)
    .nullable()
    .optional(),
});

export type CreateAssessmentInput = z.infer<typeof createAssessmentSchema>;
export type UpdateAssessmentInput = z.infer<typeof updateAssessmentSchema>;
export type CreateAssessmentItemInput = z.infer<
  typeof createAssessmentItemSchema
>;
export type UpdateAssessmentItemInput = z.infer<
  typeof updateAssessmentItemSchema
>;
export type RubricCriterion = z.infer<typeof rubricCriterionSchema>;
export type AchievementCriterion = z.infer<typeof achievementCriterionSchema>;
export type UpsertRubricInput = z.infer<typeof upsertRubricSchema>;
