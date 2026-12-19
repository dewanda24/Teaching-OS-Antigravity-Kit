import { apiError, apiSuccess, formatZodError } from "@/lib/api-response";
import { handleCurriculumRouteError } from "@/lib/curriculum-error";
import { reorderObjectivesSchema, uuidSchema } from "@/schemas/curriculum";
import { reorderObjectives } from "@/services/curriculum/curriculum.service";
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
        "ID proyek tidak valid.",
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
    const parsed = reorderObjectivesSchema.safeParse(normalized);
    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Daftar urutan ID TP tidak valid.",
        formatZodError(parsed.error)
      );
    }

    const updated = await reorderObjectives(
      supabase,
      user.id,
      parsedId.data,
      parsed.data.objective_ids
    );
    return apiSuccess(updated);
  } catch (error) {
    return handleCurriculumRouteError(error, "Gagal menyimpan urutan TP.");
  }
}
