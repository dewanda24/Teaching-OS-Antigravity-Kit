import { apiError, apiSuccess, formatZodError } from "@/lib/api-response";
import { handleModuleRouteError } from "@/lib/module-error";
import { uuidSchema } from "@/schemas/curriculum";
import { createModuleVersionSchema } from "@/schemas/module";
import {
  createModuleVersionSnapshot,
  listModuleVersions,
} from "@/services/modules/module.service";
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

    const versions = await listModuleVersions(supabase, user.id, parsedId.data);
    return apiSuccess(versions);
  } catch (error) {
    return handleModuleRouteError(error, "Gagal memuat riwayat versi modul.");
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

    const parsed = createModuleVersionSchema.safeParse(rawBody);
    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Label versi modul tidak valid.",
        formatZodError(parsed.error)
      );
    }

    const snapshot = await createModuleVersionSnapshot(
      supabase,
      user.id,
      parsedId.data,
      parsed.data
    );
    return apiSuccess(snapshot, 201);
  } catch (error) {
    return handleModuleRouteError(
      error,
      "Gagal menyimpan snapshot versi modul."
    );
  }
}
