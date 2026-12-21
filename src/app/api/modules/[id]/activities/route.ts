import { apiError, apiSuccess, formatZodError } from "@/lib/api-response";
import { handleActivityRouteError } from "@/lib/activity-error";
import { uuidSchema } from "@/schemas/curriculum";
import { createActivitySchema } from "@/schemas/activity";
import {
  createActivity,
  listActivitiesByModule,
} from "@/services/activities/activity.service";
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

    const result = await listActivitiesByModule(
      supabase,
      user.id,
      parsedId.data
    );
    return apiSuccess(result);
  } catch (error) {
    return handleActivityRouteError(
      error,
      "Gagal memuat daftar aktivitas pembelajaran."
    );
  }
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

    const parsed = createActivitySchema.safeParse(rawBody);
    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Data aktivitas pembelajaran belum valid.",
        formatZodError(parsed.error)
      );
    }

    const created = await createActivity(
      supabase,
      user.id,
      parsedId.data,
      parsed.data
    );
    return apiSuccess(created, 201);
  } catch (error) {
    return handleActivityRouteError(
      error,
      "Gagal menambahkan aktivitas pembelajaran."
    );
  }
}
