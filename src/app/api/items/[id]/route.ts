import { apiError, apiSuccess, formatZodError } from "@/lib/api-response";
import { handleAssessmentRouteError } from "@/lib/assessment-error";
import { uuidSchema } from "@/schemas/curriculum";
import { updateAssessmentItemSchema } from "@/schemas/assessment";
import {
  deleteAssessmentItem,
  updateAssessmentItem,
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
        "ID butir soal tidak valid.",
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

    const parsed = updateAssessmentItemSchema.safeParse(rawBody);
    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Data pembaruan butir soal belum valid.",
        formatZodError(parsed.error)
      );
    }

    const updated = await updateAssessmentItem(
      supabase,
      user.id,
      parsedId.data,
      parsed.data
    );
    return apiSuccess(updated);
  } catch (error) {
    return handleAssessmentRouteError(error, "Gagal memperbarui butir soal.");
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
        "ID butir soal tidak valid.",
        formatZodError(parsedId.error)
      );
    }

    const deleted = await deleteAssessmentItem(supabase, user.id, parsedId.data);
    return apiSuccess(deleted);
  } catch (error) {
    return handleAssessmentRouteError(error, "Gagal menghapus butir soal.");
  }
}
