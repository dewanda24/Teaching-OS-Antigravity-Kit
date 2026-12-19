import { apiError, apiSuccess, formatZodError } from "@/lib/api-response";
import { handleCurriculumRouteError } from "@/lib/curriculum-error";
import { createPathwaySchema, uuidSchema } from "@/schemas/curriculum";
import {
  createPathway,
  listPathwaysByProject,
} from "@/services/curriculum/curriculum.service";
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
        "ID proyek tidak valid.",
        formatZodError(parsedId.error)
      );
    }

    const pathways = await listPathwaysByProject(
      supabase,
      user.id,
      parsedId.data
    );
    return apiSuccess(pathways);
  } catch (error) {
    return handleCurriculumRouteError(
      error,
      "Gagal memuat Alur Tujuan Pembelajaran (ATP)."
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
        "ID proyek tidak valid.",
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

    const parsed = createPathwaySchema.safeParse(rawBody);
    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Data ATP belum valid.",
        formatZodError(parsed.error)
      );
    }

    const created = await createPathway(
      supabase,
      user.id,
      parsedId.data,
      parsed.data
    );
    return apiSuccess(created, 201);
  } catch (error) {
    return handleCurriculumRouteError(
      error,
      "Gagal membuat Alur Tujuan Pembelajaran (ATP)."
    );
  }
}
