import { z } from "zod";
import {
  EDUCATION_LEVELS,
  GRADES,
  PHASES,
  PROJECT_STATUSES,
} from "@/lib/constants/learning";

const optionalTrimmedText = (maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength, `Maksimal ${maxLength} karakter.`)
    .optional();

export const projectIdSchema = z.string().uuid("ID proyek tidak valid.");

export const createProjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "Nama proyek minimal 3 karakter.")
    .max(160, "Nama proyek maksimal 160 karakter."),
  description: optionalTrimmedText(1000),
  education_level: z.enum(EDUCATION_LEVELS, {
    message: "Pilih jenjang pendidikan SMA atau SMK.",
  }),
  phase: z.enum(PHASES, {
    message: "Pilih fase E atau F.",
  }),
  grade: z.enum(GRADES, {
    message: "Pilih kelas X, XI, atau XII.",
  }),
  subject: z
    .string()
    .trim()
    .min(2, "Mata pelajaran minimal 2 karakter.")
    .max(80, "Mata pelajaran maksimal 80 karakter."),
  topic: z
    .string()
    .trim()
    .min(2, "Materi/topik minimal 2 karakter.")
    .max(200, "Materi/topik maksimal 200 karakter."),
  allocation_minutes: z
    .number({ message: "Alokasi waktu harus berupa angka (menit)." })
    .int("Alokasi waktu harus bilangan bulat.")
    .positive("Alokasi waktu harus lebih dari 0 menit.")
    .max(10000, "Alokasi waktu maksimal 10.000 menit."),
  status: z.enum(PROJECT_STATUSES).optional(),
  learner_characteristics: optionalTrimmedText(2000),
  learning_model: optionalTrimmedText(160),
  facilities: optionalTrimmedText(2000),
  curriculum_version_id: z
    .string()
    .trim()
    .refine(
      (value) =>
        value.length === 0 ||
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          value
        ),
      "ID versi kurikulum tidak valid."
    )
    .optional(),
});

export const updateProjectSchema = createProjectSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu kolom harus dikirim untuk diperbarui.",
  });

export const deleteProjectConfirmSchema = z.object({
  confirm: z.literal(true, {
    message: "Konfirmasi penghapusan eksplisit wajib bernilai true.",
  }),
});

export const projectListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().datetime({ offset: true }).optional(),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type ProjectListQuery = z.infer<typeof projectListQuerySchema>;
