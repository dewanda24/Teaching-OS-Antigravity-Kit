import { apiError, apiSuccess, formatZodError } from "@/lib/api-response";
import { handleCurriculumRouteError } from "@/lib/curriculum-error";
import { createCurriculumVersionSchema } from "@/schemas/curriculum";
import {
  createCurriculumVersion,
  listCurriculumVersions,
} from "@/services/curriculum/curriculum.service";
import { getAuthenticatedUser } from "@/services/supabase/server";

export async function GET() {
  try {
    const { supabase, user } = await getAuthenticatedUser();
    if (!user) {
      return apiError(
        "UNAUTHENTICATED",
        "Sesi login tidak ditemukan. Silakan masuk kembali."
      );
    }

    const versions = await listCurriculumVersions(supabase, user.id);
    return apiSuccess(versions);
  } catch (error) {
    return handleCurriculumRouteError(
      error,
      "Gagal memuat daftar versi kurikulum."
    );
  }
}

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

    const parsed = createCurriculumVersionSchema.safeParse(rawBody);
    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Data versi kurikulum belum valid.",
        formatZodError(parsed.error)
      );
    }

    const created = await createCurriculumVersion(
      supabase,
      user.id,
      parsed.data
    );
    return apiSuccess(created, 201);
  } catch (error) {
    return handleCurriculumRouteError(
      error,
      "Gagal membuat versi kurikulum baru."
    );
  }
}
