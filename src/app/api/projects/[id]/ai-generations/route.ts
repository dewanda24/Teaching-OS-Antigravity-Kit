import { apiError, apiSuccess, formatZodError } from "@/lib/api-response";
import { handleAIRouteError } from "@/lib/ai-error";
import { uuidSchema } from "@/schemas/curriculum";
import { listProjectAIGenerations } from "@/services/ai/generators/generation.service";
import { getAuthenticatedUser } from "@/services/supabase/server";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, context: RouteContext) {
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
        "ID proyek tidak valid.",
        formatZodError(parsedId.error)
      );
    }

    const { searchParams } = new URL(request.url);
    const limitParam = Number(searchParams.get("limit") ?? 20);
    const limit = Number.isFinite(limitParam) ? limitParam : 20;

    const history = await listProjectAIGenerations(
      supabase,
      user.id,
      parsedId.data,
      limit
    );
    return apiSuccess(history);
  } catch (error) {
    return handleAIRouteError(
      error,
      "Gagal memuat riwayat generasi AI proyek."
    );
  }
}
