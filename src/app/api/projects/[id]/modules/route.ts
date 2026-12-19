import { apiError, apiSuccess, formatZodError } from "@/lib/api-response";
import { handleModuleRouteError } from "@/lib/module-error";
import { uuidSchema } from "@/schemas/curriculum";
import { createModuleSchema } from "@/schemas/module";
import {
  createModuleWithDefaultSections,
  listModulesByProject,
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
        "ID proyek tidak valid.",
        formatZodError(parsedId.error)
      );
    }

    const modules = await listModulesByProject(
      supabase,
      user.id,
      parsedId.data
    );
    return apiSuccess(modules);
  } catch (error) {
    return handleModuleRouteError(error, "Gagal memuat daftar modul ajar.");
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

    const parsed = createModuleSchema.safeParse(rawBody);
    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Data modul ajar belum valid.",
        formatZodError(parsed.error)
      );
    }

    const created = await createModuleWithDefaultSections(
      supabase,
      user.id,
      parsedId.data,
      parsed.data
    );
    return apiSuccess(created, 201);
  } catch (error) {
    return handleModuleRouteError(error, "Gagal membuat modul ajar baru.");
  }
}
