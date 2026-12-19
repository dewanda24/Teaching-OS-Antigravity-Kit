import Link from "next/link";
import { redirect } from "next/navigation";
import { Clock, FolderKanban, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PROJECT_STATUS_LABELS } from "@/lib/constants/learning";
import {
  listProjects,
  type ProjectRecord,
} from "@/services/projects/project.service";
import { getAuthenticatedUser } from "@/services/supabase/server";

export default async function ProjectsPage() {
  const { supabase, user } = await getAuthenticatedUser();
  if (!user) {
    redirect("/login");
  }

  let projects: ProjectRecord[] = [];
  let loadError: string | null = null;

  try {
    const result = await listProjects(supabase, user.id, { limit: 50 });
    projects = result.items;
  } catch {
    loadError =
      "Daftar proyek gagal dimuat. Pastikan migration 0003_projects.sql sudah dijalankan lalu muat ulang halaman.";
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Proyek Saya
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Setiap proyek menyimpan identitas pembelajaran, kurikulum, modul
            ajar, aktivitas, dan asesmen secara terpadu.
          </p>
        </div>
        <Button asChild>
          <Link href="/projects/new">
            <Plus aria-hidden="true" />
            Proyek Baru
          </Link>
        </Button>
      </header>

      {loadError ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {loadError}
        </div>
      ) : null}

      {!loadError && projects.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <FolderKanban className="size-6" aria-hidden="true" />
            </div>
            <h2 className="text-base font-semibold text-foreground">
              Belum ada proyek pembelajaran
            </h2>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Buat proyek pertama Anda untuk mulai menyusun perangkat
              pembelajaran Informatika.
            </p>
            <Button asChild className="mt-5">
              <Link href="/projects/new">
                <Plus aria-hidden="true" />
                Buat Proyek Pertama
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {projects.map((project) => (
            <Link
              key={project.id}
              href={`/projects/${project.id}`}
              className="group block"
            >
              <Card className="h-full transition-colors group-hover:border-primary/40">
                <CardHeader>
                  <div className="flex items-start justify-between gap-3">
                    <CardTitle className="text-base group-hover:text-primary">
                      {project.name}
                    </CardTitle>
                    <Badge
                      variant={
                        project.status === "active"
                          ? "default"
                          : project.status === "draft"
                            ? "secondary"
                            : "muted"
                      }
                    >
                      {PROJECT_STATUS_LABELS[project.status]}
                    </Badge>
                  </div>
                  <CardDescription>
                    {project.education_level} · Fase {project.phase} · Kelas{" "}
                    {project.grade} · {project.subject}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <p className="font-medium text-foreground">{project.topic}</p>
                  {project.description ? (
                    <p className="line-clamp-2 text-muted-foreground">
                      {project.description}
                    </p>
                  ) : null}
                  <div className="flex items-center gap-1.5 pt-1 text-xs text-muted-foreground">
                    <Clock className="size-3.5" aria-hidden="true" />
                    <span>Alokasi: {project.allocation_minutes} menit</span>
                    {project.learning_model ? (
                      <span>· {project.learning_model}</span>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
