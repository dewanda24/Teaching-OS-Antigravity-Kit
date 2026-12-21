import { apiError, apiSuccess, formatZodError } from "@/lib/api-response";
import { handleAIRouteError } from "@/lib/ai-error";
import { uuidSchema } from "@/schemas/curriculum";
import { approveAIGeneration } from "@/services/ai/generators/generation.service";
import { approveGenerationRequestSchema } from "@/services/ai/schemas/generation.schemas";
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
        "ID generasi AI tidak valid.",
        formatZodError(parsedId.error)
      );
    }

    let rawBody: unknown = {};
    const text = await request.text();
    if (text.trim().length > 0) {
      try {
        rawBody = JSON.parse(text);
      } catch {
        return apiError(
          "VALIDATION_ERROR",
          "Body permintaan harus berupa JSON yang valid."
        );
      }
    }

    const parsed = approveGenerationRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Payload persetujuan tidak valid.",
        formatZodError(parsed.error)
      );
    }

    const result = await approveAIGeneration(
      supabase,
      user.id,
      parsedId.data,
      parsed.data.edited_content,
      { targetAssessmentId: parsed.data.target_assessment_id }
    );
    return apiSuccess(result);
  } catch (error) {
    return handleAIRouteError(
      error,
      "Gagal menerapkan draft AI ke modul. Coba kembali."
    );
  }
}
