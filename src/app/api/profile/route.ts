import { apiError, apiSuccess, formatZodError } from "@/lib/api-response";
import { profileUpdateSchema } from "@/schemas/profile";
import {
  getProfileByUserId,
  updateProfileByUserId,
} from "@/services/profiles/profile.service";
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

    const profile = await getProfileByUserId(supabase, user.id);
    if (!profile) {
      return apiError(
        "NOT_FOUND",
        "Profil pengguna belum tersedia. Pastikan trigger profil di database sudah aktif."
      );
    }

    return apiSuccess(profile);
  } catch {
    return apiError(
      "INTERNAL",
      "Gagal memuat profil pengguna. Coba muat ulang halaman beberapa saat lagi."
    );
  }
}

export async function PATCH(request: Request) {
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

    const parsed = profileUpdateSchema.safeParse(rawBody);
    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Data profil belum valid. Periksa kembali kolom yang ditandai.",
        formatZodError(parsed.error)
      );
    }

    const updated = await updateProfileByUserId(
      supabase,
      user.id,
      parsed.data
    );
    if (!updated) {
      return apiError(
        "NOT_FOUND",
        "Profil pengguna tidak ditemukan untuk diperbarui."
      );
    }

    return apiSuccess(updated);
  } catch {
    return apiError(
      "INTERNAL",
      "Gagal menyimpan perubahan profil. Coba kembali beberapa saat lagi."
    );
  }
}
