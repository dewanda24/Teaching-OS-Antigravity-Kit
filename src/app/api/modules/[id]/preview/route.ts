import { apiError, apiSuccess, formatZodError } from "@/lib/api-response";
import { handleDocumentRouteError } from "@/lib/document-error";
import { uuidSchema } from "@/schemas/curriculum";
import { getModuleDocumentPreview } from "@/services/document/document.service";
import { getAuthenticatedUser } from "@/services/supabase/server";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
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

    const preview = await getModuleDocumentPreview(
      supabase,
      user.id,
      parsedId.data
    );
    return apiSuccess(preview);
  } catch (error) {
    return handleDocumentRouteError(
      error,
      "Gagal memuat pratinjau dokumen modul ajar."
    );
  }
}
