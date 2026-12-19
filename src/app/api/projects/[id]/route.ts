import { apiError, apiSuccess, formatZodError } from "@/lib/api-response";
import {
  deleteProjectConfirmSchema,
  projectIdSchema,
  updateProjectSchema,
} from "@/schemas/project";
import {
  getProjectById,
  getProjectDependencies,
  softDeleteProject,
  updateProject,
} from "@/services/projects/project.service";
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
    const parsedId = projectIdSchema.safeParse(id);
    if (!parsedId.success) {
      return apiError(
        "VALIDATION_ERROR",
        "ID proyek tidak valid.",
        formatZodError(parsedId.error)
      );
    }

    const project = await getProjectById(supabase, user.id, parsedId.data);
    if (!project) {
      return apiError("NOT_FOUND", "Proyek tidak ditemukan.");
    }

    const dependencies = await getProjectDependencies(
      supabase,
      user.id,
      parsedId.data
    );

    return apiSuccess({
      ...project,
      dependencies: dependencies ?? { modules: 0, objectives: 0 },
    });
  } catch {
    return apiError(
      "INTERNAL",
      "Gagal memuat detail proyek. Coba muat ulang halaman."
    );
  }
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
    const parsedId = projectIdSchema.safeParse(id);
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

    const parsed = updateProjectSchema.safeParse(rawBody);
    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Data pembaruan proyek belum valid.",
        formatZodError(parsed.error)
      );
    }

    const updated = await updateProject(
      supabase,
      user.id,
      parsedId.data,
      parsed.data
    );
    if (!updated) {
      return apiError("NOT_FOUND", "Proyek tidak ditemukan.");
    }

    return apiSuccess(updated);
  } catch {
    return apiError(
      "INTERNAL",
      "Gagal memperbarui proyek. Coba kembali beberapa saat lagi."
    );
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const { supabase, user } = await getAuthenticatedUser();
    if (!user) {
      return apiError(
        "UNAUTHENTICATED",
        "Sesi login tidak ditemukan. Silakan masuk kembali."
      );
    }

    const { id } = await context.params;
    const parsedId = projectIdSchema.safeParse(id);
    if (!parsedId.success) {
      return apiError(
        "VALIDATION_ERROR",
        "ID proyek tidak valid.",
        formatZodError(parsedId.error)
      );
    }

    const { searchParams } = new URL(request.url);
    const queryConfirm = searchParams.get("confirm") === "true";

    let bodyConfirm = false;
    if (!queryConfirm) {
      try {
        const rawBody: unknown = await request.json();
        const parsedConfirm = deleteProjectConfirmSchema.safeParse(rawBody);
        bodyConfirm = parsedConfirm.success;
      } catch {
        bodyConfirm = false;
      }
    }

    if (!queryConfirm && !bodyConfirm) {
      return apiError(
        "VALIDATION_ERROR",
        "Penghapusan proyek memerlukan konfirmasi eksplisit ({ confirm: true } atau ?confirm=true)."
      );
    }

    const deleted = await softDeleteProject(supabase, user.id, parsedId.data);
    if (!deleted) {
      return apiError("NOT_FOUND", "Proyek tidak ditemukan.");
    }

    return apiSuccess(deleted);
  } catch {
    return apiError(
      "INTERNAL",
      "Gagal menghapus proyek. Coba kembali beberapa saat lagi."
    );
  }
}
