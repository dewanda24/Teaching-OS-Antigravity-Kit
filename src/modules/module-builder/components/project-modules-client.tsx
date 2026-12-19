"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Copy, FileText, Loader2, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MODULE_STATUS_LABELS } from "@/schemas/module";
import type { ModuleRecord } from "@/services/modules/module.service";
import type { ProjectRecord } from "@/services/projects/project.service";

interface ProjectModulesClientProps {
  project: ProjectRecord;
  initialModules: ModuleRecord[];
}

export function ProjectModulesClient({
  project,
  initialModules,
}: ProjectModulesClientProps) {
  const router = useRouter();
  const [modules, setModules] = useState<ModuleRecord[]>(initialModules);
  const [title, setTitle] = useState(`Modul Ajar — ${project.topic}`);
  const [creating, setCreating] = useState(false);
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleCreateModule(event: React.FormEvent) {
    event.preventDefault();
    setCreating(true);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/projects/${project.id}/modules`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: ModuleRecord;
        error?: { message?: string };
      };
      if (!res.ok || !json.success || !json.data) {
        setErrorMessage(json.error?.message || "Gagal membuat modul ajar.");
        return;
      }
      router.push(`/modules/${json.data.id}`);
      router.refresh();
    } catch {
      setErrorMessage("Gagal terhubung ke server saat membuat modul.");
    } finally {
      setCreating(false);
    }
  }

  async function handleDuplicate(moduleId: string) {
    setDuplicatingId(moduleId);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/modules/${moduleId}/duplicate`, {
        method: "POST",
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: ModuleRecord;
        error?: { message?: string };
      };
      if (!res.ok || !json.success || !json.data) {
        setErrorMessage(json.error?.message || "Gagal menduplikasi modul.");
        return;
      }
      setModules((prev) => [json.data!, ...prev]);
    } catch {
      setErrorMessage("Gagal terhubung ke server saat menduplikasi modul.");
    } finally {
      setDuplicatingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/projects/${project.id}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Kembali ke detail proyek
        </Link>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-foreground">
          Modul Ajar — {project.name}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {project.education_level} · Fase {project.phase} · Kelas{" "}
          {project.grade} · {project.topic} ({project.allocation_minutes} menit)
        </p>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {errorMessage}
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Buat Modul Ajar Baru</CardTitle>
          <CardDescription>
            12 bagian standar modul ajar (termasuk 8 Dimensi Profil Lulusan)
            akan dibuat otomatis dan diisi awal dari identitas proyek Anda.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleCreateModule}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="module_title">Judul Modul Ajar</Label>
              <Input
                id="module_title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Modul Ajar Variabel Informatika Fase E"
              />
            </div>
            <Button type="submit" disabled={creating}>
              {creating ? (
                <>
                  <Loader2 className="animate-spin" />
                  Membuat...
                </>
              ) : (
                <>
                  <Plus />
                  Buat Modul
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {modules.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <FileText className="mb-3 size-10 text-muted-foreground" />
            <h2 className="text-base font-semibold text-foreground">
              Belum ada modul ajar di proyek ini
            </h2>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Buat modul ajar pertama Anda di atas untuk membuka editor 3 panel
              Module Builder.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {modules.map((mod) => (
            <Card key={mod.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={`/modules/${mod.id}`}
                    className="font-semibold text-foreground hover:text-primary hover:underline"
                  >
                    {mod.title}
                  </Link>
                  <Badge
                    variant={
                      mod.status === "approved"
                        ? "secondary"
                        : mod.status === "in_review"
                          ? "accent"
                          : "default"
                    }
                  >
                    {MODULE_STATUS_LABELS[mod.status]}
                  </Badge>
                </div>
                <CardDescription>
                  Versi aktif v{mod.version_number}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex items-center justify-between gap-2">
                <Button asChild size="sm">
                  <Link href={`/modules/${mod.id}`}>Buka Editor</Link>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={duplicatingId === mod.id}
                  onClick={() => handleDuplicate(mod.id)}
                >
                  <Copy className="size-3.5" />
                  {duplicatingId === mod.id ? "Menyalin..." : "Duplikasi"}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
