import { z } from "zod";

export const ACTIVITY_STAGES = ["opening", "core", "closing"] as const;
export type ActivityStage = (typeof ACTIVITY_STAGES)[number];

export const ACTIVITY_STAGE_LABELS: Record<ActivityStage, string> = {
  opening: "Pendahuluan",
  core: "Inti",
  closing: "Penutup",
};

export const ACTIVITY_TYPES = [
  "apperception",
  "discussion",
  "guided_practice",
  "independent_practice",
  "project_work",
  "presentation",
  "reflection",
  "assessment",
  "other",
] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export const ACTIVITY_TYPE_LABELS: Record<ActivityType, string> = {
  apperception: "Apersepsi / Pemantik",
  discussion: "Diskusi Kelompok",
  guided_practice: "Praktik Terbimbing",
  independent_practice: "Latihan Mandiri",
  project_work: "Pengerjaan Proyek",
  presentation: "Presentasi & Umpan Balik",
  reflection: "Refleksi",
  assessment: "Asesmen",
  other: "Lainnya",
};

const optionalTrimmed = (maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength, `Maksimal ${maxLength} karakter.`)
    .optional();

export const createActivitySchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Judul aktivitas minimal 3 karakter.")
    .max(200, "Judul aktivitas maksimal 200 karakter."),
  description: optionalTrimmed(1500),
  instructions: z
    .string()
    .trim()
    .min(1, "Instruksi aktivitas wajib diisi.")
    .max(4000, "Instruksi maksimal 4000 karakter."),
  activity_type: z.enum(ACTIVITY_TYPES).default("guided_practice"),
  stage: z.enum(ACTIVITY_STAGES, {
    message: "Pilih tahap opening (Pendahuluan), core (Inti), atau closing (Penutup).",
  }),
  learning_model: optionalTrimmed(160),
  method: optionalTrimmed(160),
  media_resources: optionalTrimmed(1000),
  duration_minutes: z
    .number({ message: "Durasi harus berupa angka (menit)." })
    .int("Durasi harus bilangan bulat.")
    .min(0, "Durasi tidak boleh negatif.")
    .max(10000, "Durasi maksimal 10.000 menit."),
});

export const updateActivitySchema = createActivitySchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu kolom aktivitas harus diubah.",
  });

export const reorderActivitiesSchema = z.object({
  activity_ids: z
    .array(z.string().uuid("ID aktivitas tidak valid."))
    .min(1, "Minimal satu ID aktivitas diperlukan."),
});

export const replaceActivityObjectivesSchema = z.object({
  objective_ids: z.array(z.string().uuid("ID TP tidak valid.")),
});

export type CreateActivityInput = z.infer<typeof createActivitySchema>;
export type UpdateActivityInput = z.infer<typeof updateActivitySchema>;
