import { apiError, apiSuccess, formatZodError } from "@/lib/api-response";
import { handleAIRouteError } from "@/lib/ai-error";
import { uuidSchema } from "@/schemas/curriculum";
import { rejectAIGeneration } from "@/services/ai/generators/generation.service";
import { getAuthenticatedUser } from "@/services/supabase/server";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(_request: Request, context: RouteContext) {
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

    const rejected = await rejectAIGeneration(supabase, user.id, parsedId.data);
    return apiSuccess(rejected);
  } catch (error) {
    return handleAIRouteError(error, "Gagal menolak draft AI.");
  }
}
