import { apiError, apiSuccess, formatZodError } from "@/lib/api-response";
import { handleCurriculumRouteError } from "@/lib/curriculum-error";
import { updateReferenceSchema, uuidSchema } from "@/schemas/curriculum";
import {
  deleteReference,
  updateReference,
} from "@/services/curriculum/curriculum.service";
import { getAuthenticatedUser } from "@/services/supabase/server";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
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
        "ID referensi tidak valid.",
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

    const parsed = updateReferenceSchema.safeParse(rawBody);
    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Data pembaruan referensi belum valid.",
        formatZodError(parsed.error)
      );
    }

    const updated = await updateReference(
      supabase,
      user.id,
      parsedId.data,
      parsed.data
    );
    return apiSuccess(updated);
  } catch (error) {
    return handleCurriculumRouteError(
      error,
      "Gagal memperbarui referensi kurikulum."
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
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
        "ID referensi tidak valid.",
        formatZodError(parsedId.error)
      );
    }

    const deleted = await deleteReference(supabase, user.id, parsedId.data);
    return apiSuccess(deleted);
  } catch (error) {
    return handleCurriculumRouteError(
      error,
      "Gagal menghapus referensi kurikulum."
    );
  }
}
