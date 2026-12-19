import { apiError, apiSuccess, formatZodError } from "@/lib/api-response";
import { handleCurriculumRouteError } from "@/lib/curriculum-error";
import { createOutcomeSchema, uuidSchema } from "@/schemas/curriculum";
import {
  createOutcome,
  listOutcomesByVersion,
} from "@/services/curriculum/curriculum.service";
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
        "ID versi kurikulum tidak valid.",
        formatZodError(parsedId.error)
      );
    }

    const { searchParams } = new URL(request.url);
    const phaseParam = searchParams.get("phase");
    const phase =
      phaseParam === "E" || phaseParam === "F" ? phaseParam : undefined;

    const outcomes = await listOutcomesByVersion(
      supabase,
      user.id,
      parsedId.data,
      { phase }
    );
    return apiSuccess(outcomes);
  } catch (error) {
    return handleCurriculumRouteError(
      error,
      "Gagal memuat daftar Capaian Pembelajaran (CP)."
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
        "ID versi kurikulum tidak valid.",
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

    const parsed = createOutcomeSchema.safeParse(rawBody);
    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Data Capaian Pembelajaran (CP) belum valid.",
        formatZodError(parsed.error)
      );
    }

    const created = await createOutcome(
      supabase,
      user.id,
      parsedId.data,
      parsed.data
    );
    return apiSuccess(created, 201);
  } catch (error) {
    return handleCurriculumRouteError(
      error,
      "Gagal menambahkan Capaian Pembelajaran (CP)."
    );
  }
}
