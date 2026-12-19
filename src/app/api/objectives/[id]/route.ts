import { apiError, apiSuccess, formatZodError } from "@/lib/api-response";
import { handleCurriculumRouteError } from "@/lib/curriculum-error";
import { updateObjectiveSchema, uuidSchema } from "@/schemas/curriculum";
import {
  deleteObjective,
  updateObjective,
} from "@/services/curriculum/curriculum.service";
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
        "ID TP tidak valid.",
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

    const parsed = updateObjectiveSchema.safeParse(rawBody);
    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Data pembaruan TP belum valid.",
        formatZodError(parsed.error)
      );
    }

    const updated = await updateObjective(
      supabase,
      user.id,
      parsedId.data,
      parsed.data,
      { actor: "user" }
    );
    return apiSuccess(updated);
  } catch (error) {
    return handleCurriculumRouteError(
      error,
      "Gagal memperbarui Tujuan Pembelajaran (TP)."
    );
  }
}

export async function DELETE(request: Request, context: RouteContext) {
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
        "ID TP tidak valid.",
        formatZodError(parsedId.error)
      );
    }

    const { searchParams } = new URL(request.url);
    const force = searchParams.get("force") === "true";

    const deleted = await deleteObjective(supabase, user.id, parsedId.data, {
      force,
    });
    return apiSuccess(deleted);
  } catch (error) {
    return handleCurriculumRouteError(
      error,
      "Gagal menghapus Tujuan Pembelajaran (TP)."
    );
  }
}
