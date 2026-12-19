import Link from "next/link";
import { ArrowRight, FolderKanban, Plus, Settings } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getAuthenticatedUser } from "@/services/supabase/server";

interface ProjectSummaryRow {
  id: string;
  name: string;
  topic: string;
  phase: string;
  grade: string;
  status: string;
  updated_at: string;
}

export default async function DashboardPage() {
  const { supabase, user } = await getAuthenticatedUser();
  let projects: ProjectSummaryRow[] = [];
  let loadError: string | null = null;

  if (user) {
    const { data, error } = await supabase
      .from("projects")
      .select("id, name, topic, phase, grade, status, updated_at")
      .eq("user_id", user.id)
      .is("deleted_at", null)
      .order("updated_at", { ascending: false })
      .limit(5);

    if (error) {
      loadError =
        "Daftar proyek belum dapat dimuat. Pastikan migration database sudah dijalankan lalu muat ulang halaman.";
    } else if (data) {
      projects = data as ProjectSummaryRow[];
    }
  }

  const totalCount = projects.length;
  const activeCount = projects.filter((p) => p.status === "active").length;
  const draftCount = projects.filter((p) => p.status === "draft").length;

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Kelola proyek perangkat pembelajaran Informatika Anda dalam satu
            workspace terpadu.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button asChild variant="outline">
            <Link href="/settings">
              <Settings aria-hidden="true" />
              Identitas Sekolah
            </Link>
          </Button>
          <Button asChild>
            <Link href="/projects/new">
              <Plus aria-hidden="true" />
              Proyek Baru
            </Link>
          </Button>
        </div>
      </header>

      {loadError ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {loadError}
        </div>
      ) : null}

      <section className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Proyek Terbaru</CardDescription>
            <CardTitle className="text-3xl">{totalCount}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Menampilkan hingga 5 proyek terakhir yang diperbarui.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Status Aktif</CardDescription>
            <CardTitle className="text-3xl text-primary">
              {activeCount}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Proyek yang sedang berjalan di semester ini.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Status Draft</CardDescription>
            <CardTitle className="text-3xl text-secondary">
              {draftCount}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Perangkat pembelajaran yang masih dalam penyusunan.
            </p>
          </CardContent>
        </Card>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-foreground">
            Proyek Terakhir
          </h2>
          <Link
            href="/projects"
            className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
          >
            Lihat semua
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        {projects.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                <FolderKanban className="size-6" aria-hidden="true" />
              </div>
              <h3 className="text-base font-semibold text-foreground">
                Belum ada proyek pembelajaran
              </h3>
              <p className="mt-1 max-w-md text-sm text-muted-foreground">
                Mulai dengan membuat proyek pembelajaran pertama Anda untuk
                menentukan fase, kelas, materi, dan alokasi waktu.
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
                        {project.status}
                      </Badge>
                    </div>
                    <CardDescription>
                      Fase {project.phase} · Kelas {project.grade} ·{" "}
                      {project.topic}
                    </CardDescription>
                  </CardHeader>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
