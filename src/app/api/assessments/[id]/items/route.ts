import { apiError, apiSuccess, formatZodError } from "@/lib/api-response";
import { handleAssessmentRouteError } from "@/lib/assessment-error";
import { uuidSchema } from "@/schemas/curriculum";
import { createAssessmentItemSchema } from "@/schemas/assessment";
import { createAssessmentItem } from "@/services/assessments/assessment.service";
import { getAuthenticatedUser } from "@/services/supabase/server";

interface RouteContext {
  params: Promise<{ id: string }>;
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

    const parsed = createAssessmentItemSchema.safeParse(rawBody);
    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Data butir soal belum valid.",
        formatZodError(parsed.error)
      );
    }

    const created = await createAssessmentItem(
      supabase,
      user.id,
      parsedId.data,
      parsed.data
    );
    return apiSuccess(created, 201);
  } catch (error) {
    return handleAssessmentRouteError(error, "Gagal menambahkan butir soal.");
  }
}
