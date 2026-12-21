import { apiError, apiSuccess, formatZodError } from "@/lib/api-response";
import { handleDocumentRouteError } from "@/lib/document-error";
import { uuidSchema } from "@/schemas/curriculum";
import { createExportDownloadUrl } from "@/services/document/document.service";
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
        "ID ekspor tidak valid.",
        formatZodError(parsedId.error)
      );
    }

    const result = await createExportDownloadUrl(
      supabase,
      user.id,
      parsedId.data
    );
    return apiSuccess(result);
  } catch (error) {
    return handleDocumentRouteError(
      error,
      "Gagal membuat tautan unduhan dokumen."
    );
  }
}
