import { apiError, apiSuccess, formatZodError } from "@/lib/api-response";
import { handleActivityRouteError } from "@/lib/activity-error";
import { uuidSchema } from "@/schemas/curriculum";
import { updateActivitySchema } from "@/schemas/activity";
import {
  deleteActivity,
  updateActivity,
} from "@/services/activities/activity.service";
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
        "ID aktivitas tidak valid.",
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

    const parsed = updateActivitySchema.safeParse(rawBody);
    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Data pembaruan aktivitas belum valid.",
        formatZodError(parsed.error)
      );
    }

    const updated = await updateActivity(
      supabase,
      user.id,
      parsedId.data,
      parsed.data
    );
    return apiSuccess(updated);
  } catch (error) {
    return handleActivityRouteError(
      error,
      "Gagal memperbarui aktivitas pembelajaran."
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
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
        "ID aktivitas tidak valid.",
        formatZodError(parsedId.error)
      );
    }

    const deleted = await deleteActivity(supabase, user.id, parsedId.data);
    return apiSuccess(deleted);
  } catch (error) {
    return handleActivityRouteError(
      error,
      "Gagal menghapus aktivitas pembelajaran."
    );
  }
}
