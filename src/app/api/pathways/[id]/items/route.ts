import { apiError, apiSuccess, formatZodError } from "@/lib/api-response";
import { handleCurriculumRouteError } from "@/lib/curriculum-error";
import { replacePathwayItemsSchema, uuidSchema } from "@/schemas/curriculum";
import { replacePathwayItems } from "@/services/curriculum/curriculum.service";
import { getAuthenticatedUser } from "@/services/supabase/server";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PUT(request: Request, context: RouteContext) {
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
        "ID ATP tidak valid.",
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

    const normalized = Array.isArray(rawBody)
      ? { objective_ids: rawBody }
      : rawBody;
    const parsed = replacePathwayItemsSchema.safeParse(normalized);
    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Daftar urutan TP pada ATP tidak valid.",
        formatZodError(parsed.error)
      );
    }

    const items = await replacePathwayItems(
      supabase,
      user.id,
      parsedId.data,
      parsed.data.objective_ids
    );
    return apiSuccess(items);
  } catch (error) {
    return handleCurriculumRouteError(
      error,
      "Gagal menyimpan urutan TP dalam ATP."
    );
  }
}
