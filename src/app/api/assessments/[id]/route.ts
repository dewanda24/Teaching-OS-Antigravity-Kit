import { apiError, apiSuccess, formatZodError } from "@/lib/api-response";
import { handleAssessmentRouteError } from "@/lib/assessment-error";
import { uuidSchema } from "@/schemas/curriculum";
import { updateAssessmentSchema } from "@/schemas/assessment";
import {
  deleteAssessment,
  updateAssessment,
} from "@/services/assessments/assessment.service";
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
        "ID asesmen tidak valid.",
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

    const parsed = updateAssessmentSchema.safeParse(rawBody);
    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Data pembaruan asesmen belum valid.",
        formatZodError(parsed.error)
      );
    }

    const updated = await updateAssessment(
      supabase,
      user.id,
      parsedId.data,
      parsed.data
    );
    return apiSuccess(updated);
  } catch (error) {
    return handleAssessmentRouteError(error, "Gagal memperbarui asesmen.");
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
        "ID asesmen tidak valid.",
        formatZodError(parsedId.error)
      );
    }

    const deleted = await deleteAssessment(supabase, user.id, parsedId.data);
    return apiSuccess(deleted);
  } catch (error) {
    return handleAssessmentRouteError(error, "Gagal menghapus asesmen.");
  }
}
