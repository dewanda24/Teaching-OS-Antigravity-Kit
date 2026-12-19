import { apiError, apiSuccess, formatZodError } from "@/lib/api-response";
import { handleAIRouteError } from "@/lib/ai-error";
import { generateAIDraft } from "@/services/ai/generators/generation.service";
import { generateModuleRequestSchema } from "@/services/ai/schemas/generation.schemas";
import { getAuthenticatedUser } from "@/services/supabase/server";

export async function POST(request: Request) {
  try {
    const { supabase, user } = await getAuthenticatedUser();
    if (!user) {
      return apiError(
        "UNAUTHENTICATED",
        "Sesi login tidak ditemukan. Silakan masuk kembali."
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

    const parsed = generateModuleRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Parameter permintaan generasi AI belum valid.",
        formatZodError(parsed.error)
      );
    }

    const result = await generateAIDraft(supabase, user.id, parsed.data);
    return apiSuccess(result, 201);
  } catch (error) {
    return handleAIRouteError(
      error,
      "Terjadi kendala saat menghasilkan draft AI. Konten modul Anda tidak berubah — coba kembali beberapa saat lagi."
    );
  }
}
