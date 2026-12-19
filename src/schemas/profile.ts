import { z } from "zod";

const optionalTrimmedText = (maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength, `Maksimal ${maxLength} karakter.`)
    .optional();

export const profileUpdateSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "Nama lengkap minimal 2 karakter.")
    .max(120, "Nama lengkap maksimal 120 karakter."),
  institution: optionalTrimmedText(160),
  subject: z
    .string()
    .trim()
    .min(2, "Mata pelajaran minimal 2 karakter.")
    .max(80, "Mata pelajaran maksimal 80 karakter."),
  school_name: optionalTrimmedText(160),
  school_address: optionalTrimmedText(300),
  teacher_nip: optionalTrimmedText(50),
  principal_name: optionalTrimmedText(120),
});

export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
