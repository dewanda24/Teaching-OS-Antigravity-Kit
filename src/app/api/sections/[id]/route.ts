import { apiError, apiSuccess, formatZodError } from "@/lib/api-response";
import { handleModuleRouteError } from "@/lib/module-error";
import { uuidSchema } from "@/schemas/curriculum";
import { updateModuleSectionSchema } from "@/schemas/module";
import { updateModuleSection } from "@/services/modules/module.service";
import { getAuthenticatedUser } from "@/services/supabase/server";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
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
        "ID section tidak valid.",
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

    const parsed = updateModuleSectionSchema.safeParse(rawBody);
    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Data pembaruan section belum valid.",
        formatZodError(parsed.error)
      );
    }

    const ifMatch = request.headers.get("if-match");
    const updated = await updateModuleSection(
      supabase,
      user.id,
      parsedId.data,
      parsed.data,
      { ifMatch }
    );

    return apiSuccess(updated);
  } catch (error) {
    return handleModuleRouteError(error, "Gagal menyimpan perubahan section.");
  }
}
