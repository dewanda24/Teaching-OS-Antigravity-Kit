import { apiError, apiSuccess } from "@/lib/api-response";
import { handleDocumentRouteError } from "@/lib/document-error";
import {
  deleteSchoolLogo,
  getSchoolLogoSignedUrl,
  uploadSchoolLogo,
} from "@/services/document/document.service";
import { getProfileByUserId } from "@/services/profiles/profile.service";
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
    const signedUrl = await getSchoolLogoSignedUrl(
      supabase,
      profile?.school_logo_path
    );
    return apiSuccess({
      school_logo_path: profile?.school_logo_path ?? null,
      signed_url: signedUrl,
    });
  } catch (error) {
    return handleDocumentRouteError(error, "Gagal memuat logo sekolah.");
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

    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return apiError(
        "VALIDATION_ERROR",
        "Gunakan multipart/form-data dengan field 'file'."
      );
    }

    const file = formData.get("file");
    if (!(file instanceof File)) {
      return apiError("VALIDATION_ERROR", "File logo wajib dipilih.");
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const result = await uploadSchoolLogo(supabase, user.id, {
      bytes,
      contentType: file.type,
      size: file.size,
    });
    return apiSuccess(result, 201);
  } catch (error) {
    return handleDocumentRouteError(error, "Gagal mengunggah logo sekolah.");
  }
}

export async function DELETE() {
  try {
    const { supabase, user } = await getAuthenticatedUser();
    if (!user) {
      return apiError(
        "UNAUTHENTICATED",
        "Sesi login tidak ditemukan. Silakan masuk kembali."
      );
    }

    const result = await deleteSchoolLogo(supabase, user.id);
    return apiSuccess(result);
  } catch (error) {
    return handleDocumentRouteError(error, "Gagal menghapus logo sekolah.");
  }
}
