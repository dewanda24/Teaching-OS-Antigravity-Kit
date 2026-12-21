import { apiError, apiSuccess, formatZodError } from "@/lib/api-response";
import { handleAssessmentRouteError } from "@/lib/assessment-error";
import { uuidSchema } from "@/schemas/curriculum";
import { createAssessmentSchema } from "@/schemas/assessment";
import {
  createAssessment,
  listAssessmentsByModule,
} from "@/services/assessments/assessment.service";
import { getAuthenticatedUser } from "@/services/supabase/server";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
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
        "ID modul tidak valid.",
        formatZodError(parsedId.error)
      );
    }

    const result = await listAssessmentsByModule(
      supabase,
      user.id,
      parsedId.data
    );
    return apiSuccess(result);
  } catch (error) {
    return handleAssessmentRouteError(
      error,
      "Gagal memuat daftar asesmen modul."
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
        "ID modul tidak valid.",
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

    const parsed = createAssessmentSchema.safeParse(rawBody);
    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Data asesmen belum valid.",
        formatZodError(parsed.error)
      );
    }

    const created = await createAssessment(
      supabase,
      user.id,
      parsedId.data,
      parsed.data
    );
    return apiSuccess(created, 201);
  } catch (error) {
    return handleAssessmentRouteError(error, "Gagal membuat asesmen baru.");
  }
}
