import { z } from "zod";

export const DOCUMENT_FORMATS = ["docx", "pdf"] as const;
export type DocumentFormat = (typeof DOCUMENT_FORMATS)[number];

export const DOCUMENT_EXPORT_STATUSES = [
  "processing",
  "completed",
  "failed",
] as const;
export type DocumentExportStatus = (typeof DOCUMENT_EXPORT_STATUSES)[number];

export const exportDocumentRequestSchema = z.object({
  format: z.enum(DOCUMENT_FORMATS, {
    message: "Format ekspor harus berupa 'docx' atau 'pdf'.",
  }),
});

export const LOGO_ALLOWED_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;
export const LOGO_MAX_BYTES = 2 * 1024 * 1024; // 2 MB

export type ExportDocumentRequest = z.infer<typeof exportDocumentRequestSchema>;
