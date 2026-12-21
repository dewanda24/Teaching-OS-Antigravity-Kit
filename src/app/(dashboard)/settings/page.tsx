import { redirect } from "next/navigation";
import { ProfileForm } from "@/modules/foundation/components/profile-form";
import { SchoolLogoUploader } from "@/modules/foundation/components/school-logo-uploader";
import { getSchoolLogoSignedUrl } from "@/services/document/document.service";
import { getProfileByUserId } from "@/services/profiles/profile.service";
import { getAuthenticatedUser } from "@/services/supabase/server";

export default async function SettingsPage() {
  const { supabase, user } = await getAuthenticatedUser();
  if (!user) {
    redirect("/login");
  }

  let loadError: string | null = null;
  let schoolLogoUrl: string | null = null;
  let initialValues = {
    full_name:
      typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name
        : "",
    institution: "",
    subject: "Informatika",
    school_name: "",
    school_address: "",
    teacher_nip: "",
    principal_name: "",
  };

  try {
    const profile = await getProfileByUserId(supabase, user.id);
    if (profile) {
      initialValues = {
        full_name: profile.full_name ?? initialValues.full_name,
        institution: profile.institution ?? "",
        subject: profile.subject || "Informatika",
        school_name: profile.school_name ?? "",
        school_address: profile.school_address ?? "",
        teacher_nip: profile.teacher_nip ?? "",
        principal_name: profile.principal_name ?? "",
      };
      schoolLogoUrl = await getSchoolLogoSignedUrl(
        supabase,
        profile.school_logo_path
      );
    }
  } catch {
    loadError =
      "Profil belum dapat dimuat dari database. Pastikan migration 0002_profiles.sql sudah dijalankan.";
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Pengaturan &amp; Profil
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Kelola identitas pendidik dan sekolah yang digunakan di seluruh proyek
          dan dokumen ekspor.
        </p>
      </header>

      {loadError ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {loadError}
        </div>
      ) : null}

      <SchoolLogoUploader initialLogoUrl={schoolLogoUrl} />

      <ProfileForm email={user.email ?? ""} initialValues={initialValues} />
    </div>
  );
}
