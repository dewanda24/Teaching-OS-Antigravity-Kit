import { apiError, apiSuccess, formatZodError } from "@/lib/api-response";
import { handleAssessmentRouteError } from "@/lib/assessment-error";
import { uuidSchema } from "@/schemas/curriculum";
import { upsertRubricSchema } from "@/schemas/assessment";
import { upsertAssessmentRubric } from "@/services/assessments/assessment.service";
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

    const parsed = upsertRubricSchema.safeParse(rawBody);
    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Data rubrik penilaian belum valid.",
        formatZodError(parsed.error)
      );
    }

    const rubric = await upsertAssessmentRubric(
      supabase,
      user.id,
      parsedId.data,
      parsed.data
    );
    return apiSuccess(rubric);
  } catch (error) {
    return handleAssessmentRouteError(
      error,
      "Gagal menyimpan rubrik penilaian."
    );
  }
}
