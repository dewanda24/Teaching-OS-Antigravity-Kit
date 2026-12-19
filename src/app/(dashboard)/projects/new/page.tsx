import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ProjectForm } from "@/modules/foundation/components/project-form";
import { listCurriculumVersions } from "@/services/curriculum/curriculum.service";
import { getAuthenticatedUser } from "@/services/supabase/server";

export default async function NewProjectPage() {
  const { supabase, user } = await getAuthenticatedUser();
  if (!user) {
    redirect("/login");
  }

  const curriculumVersions = await listCurriculumVersions(
    supabase,
    user.id
  ).catch(() => []);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/projects"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Kembali ke daftar proyek
        </Link>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-foreground">
          Buat Proyek Pembelajaran
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Tentukan identitas pembelajaran dan kurikulum acuan untuk memulai
          penyusunan perangkat Informatika.
        </p>
      </div>

      <ProjectForm mode="create" curriculumVersions={curriculumVersions} />
    </div>
  );
}
