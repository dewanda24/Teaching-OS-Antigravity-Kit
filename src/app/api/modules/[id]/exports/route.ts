import { apiError, apiSuccess, formatZodError } from "@/lib/api-response";
import { handleDocumentRouteError } from "@/lib/document-error";
import { uuidSchema } from "@/schemas/curriculum";
import { listModuleExports } from "@/services/document/document.service";
import { getAuthenticatedUser } from "@/services/supabase/server";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, context: RouteContext) {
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

    const url = new URL(request.url);
    const rawLimit = url.searchParams.get("limit");
    let limit = 20;
    if (rawLimit !== null) {
      const parsedLimit = Number(rawLimit);
      if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 100) {
        return apiError(
          "VALIDATION_ERROR",
          "Parameter limit harus berupa bilangan bulat antara 1 dan 100."
        );
      }
      limit = parsedLimit;
    }

    const exportsList = await listModuleExports(
      supabase,
      user.id,
      parsedId.data,
      limit
    );
    return apiSuccess(exportsList);
  } catch (error) {
    return handleDocumentRouteError(
      error,
      "Gagal memuat riwayat ekspor dokumen."
    );
  }
}
