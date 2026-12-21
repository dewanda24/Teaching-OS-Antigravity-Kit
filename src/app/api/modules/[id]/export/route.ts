import { apiError, apiSuccess, formatZodError } from "@/lib/api-response";
import { handleDocumentRouteError } from "@/lib/document-error";
import { uuidSchema } from "@/schemas/curriculum";
import { exportDocumentRequestSchema } from "@/schemas/document";
import { exportModuleDocument } from "@/services/document/document.service";
import { getAuthenticatedUser } from "@/services/supabase/server";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { supabase, user } = await getAuthenticatedUser();
    if (!user) {
      return apiError(
        "UNAUTHENTICATED",
        "Sesi login tidak ditemukan. Silakan masuk kembali."
      );
    }

    const { id } = await context.params;
    const parsedId = uuidSchema.safeParse(id);
    if (!parsedId.success) {
      return apiError(
        "VALIDATION_ERROR",
        "ID modul tidak valid.",
        formatZodError(parsedId.error)
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return apiError(
        "VALIDATION_ERROR",
        "Body permintaan harus berupa JSON yang valid."
      );
    }

    const parsed = exportDocumentRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Format ekspor tidak valid.",
        formatZodError(parsed.error)
      );
    }

    const result = await exportModuleDocument(
      supabase,
      user.id,
      parsedId.data,
      parsed.data.format
    );
    return apiSuccess(result, 201);
  } catch (error) {
    return handleDocumentRouteError(
      error,
      "Gagal mengekspor dokumen modul ajar."
    );
  }
}
