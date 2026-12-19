import { apiError, apiSuccess } from "@/lib/api-response";
import { createSupabaseServerClient } from "@/services/supabase/server";

export async function POST() {
  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signOut();

    if (error) {
      return apiError(
        "INTERNAL",
        "Gagal mengakhiri sesi. Silakan muat ulang halaman dan coba lagi."
      );
    }

    return apiSuccess({ loggedOut: true });
  } catch {
    return apiError(
      "INTERNAL",
      "Layanan autentikasi sedang tidak dapat dihubungi. Coba beberapa saat lagi."
    );
  }
}
