import { apiError, apiSuccess, formatZodError } from "@/lib/api-response";
import { handleModuleRouteError } from "@/lib/module-error";
import { uuidSchema } from "@/schemas/curriculum";
import { duplicateModule } from "@/services/modules/module.service";
import { getAuthenticatedUser } from "@/services/supabase/server";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(_request: Request, context: RouteContext) {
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

    const duplicated = await duplicateModule(supabase, user.id, parsedId.data);
    return apiSuccess(duplicated, 201);
  } catch (error) {
    return handleModuleRouteError(error, "Gagal menduplikasi modul ajar.");
  }
}
