import { apiError, apiSuccess, formatZodError } from "@/lib/api-response";
import { handleActivityRouteError } from "@/lib/activity-error";
import { uuidSchema } from "@/schemas/curriculum";
import { reorderActivitiesSchema } from "@/schemas/activity";
import { reorderActivities } from "@/services/activities/activity.service";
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

    const normalized = Array.isArray(rawBody)
      ? { activity_ids: rawBody }
      : rawBody;
    const parsed = reorderActivitiesSchema.safeParse(normalized);
    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Daftar urutan ID aktivitas tidak valid.",
        formatZodError(parsed.error)
      );
    }

    const updated = await reorderActivities(
      supabase,
      user.id,
      parsedId.data,
      parsed.data.activity_ids
    );
    return apiSuccess(updated);
  } catch (error) {
    return handleActivityRouteError(
      error,
      "Gagal menyimpan urutan aktivitas pembelajaran."
    );
  }
}
