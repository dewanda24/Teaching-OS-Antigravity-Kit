import { apiError, apiSuccess, formatZodError } from "@/lib/api-response";
import {
  createProjectSchema,
  projectListQuerySchema,
} from "@/schemas/project";
import {
  createProject,
  listProjects,
} from "@/services/projects/project.service";
import { getAuthenticatedUser } from "@/services/supabase/server";

export async function GET(request: Request) {
  try {
    const { supabase, user } = await getAuthenticatedUser();
    if (!user) {
      return apiError(
        "UNAUTHENTICATED",
        "Sesi login tidak ditemukan. Silakan masuk kembali."
      );
    }

    const { searchParams } = new URL(request.url);
    const parsedQuery = projectListQuerySchema.safeParse({
      limit: searchParams.get("limit") ?? undefined,
      cursor: searchParams.get("cursor") ?? undefined,
    });

    if (!parsedQuery.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Parameter daftar proyek tidak valid.",
        formatZodError(parsedQuery.error)
      );
    }

    const result = await listProjects(supabase, user.id, parsedQuery.data);
    return apiSuccess(result);
  } catch {
    return apiError(
      "INTERNAL",
      "Gagal memuat daftar proyek. Coba muat ulang halaman beberapa saat lagi."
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

    const parsed = createProjectSchema.safeParse(rawBody);
    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Data proyek belum valid. Periksa kembali kolom yang wajib diisi.",
        formatZodError(parsed.error)
      );
    }

    const created = await createProject(supabase, user.id, parsed.data);
    return apiSuccess(created, 201);
  } catch {
    return apiError(
      "INTERNAL",
      "Gagal membuat proyek baru. Pastikan database siap lalu coba lagi."
    );
  }
}
