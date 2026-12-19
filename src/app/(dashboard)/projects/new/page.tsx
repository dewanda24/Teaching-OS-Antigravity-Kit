import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ProjectForm } from "@/modules/foundation/components/project-form";

export default function NewProjectPage() {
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
          Tentukan identitas pembelajaran untuk memulai penyusunan perangkat
          Informatika.
        </p>
      </div>

      <ProjectForm mode="create" />
    </div>
  );
}
