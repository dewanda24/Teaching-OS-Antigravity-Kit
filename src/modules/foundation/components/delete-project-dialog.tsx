"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { ProjectDependencies } from "@/services/projects/project.service";

interface DeleteProjectDialogProps {
  projectId: string;
  projectName: string;
  dependencies: ProjectDependencies;
}

export function DeleteProjectDialog({
  projectId,
  projectName,
  dependencies,
}: DeleteProjectDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const hasDependencies =
    dependencies.modules > 0 || dependencies.objectives > 0;

  async function handleDelete() {
    if (!confirmed) return;
    setDeleting(true);
    setErrorMessage(null);

    try {
      const response = await fetch(`/api/projects/${projectId}?confirm=true`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: true }),
      });

      const payload = (await response.json()) as {
        success: boolean;
        error?: { message?: string };
      };

      if (!response.ok || !payload.success) {
        setErrorMessage(
          payload.error?.message ||
            "Gagal menghapus proyek. Muat ulang halaman lalu coba kembali."
        );
        return;
      }

      setOpen(false);
      router.push("/projects");
      router.refresh();
    } catch {
      setErrorMessage(
        "Koneksi ke server terputus saat menghapus proyek. Periksa internet Anda lalu coba lagi."
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Card className="border-destructive/30">
      <CardHeader>
        <CardTitle className="text-base text-destructive">
          Hapus Proyek
        </CardTitle>
        <CardDescription>
          Menghapus proyek akan menyembunyikan proyek beserta perangkat
          pembelajaran terkait dari daftar aktif Anda (soft delete).
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Dialog
          open={open}
          onOpenChange={(nextOpen) => {
            setOpen(nextOpen);
            if (!nextOpen) {
              setConfirmed(false);
              setErrorMessage(null);
            }
          }}
        >
          <DialogTrigger asChild>
            <Button variant="destructive">
              <Trash2 aria-hidden="true" />
              Hapus Proyek
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-destructive">
                <AlertTriangle className="size-5" aria-hidden="true" />
                Konfirmasi Penghapusan Proyek
              </DialogTitle>
              <DialogDescription>
                Anda akan menghapus proyek{" "}
                <strong className="font-semibold text-foreground">
                  {projectName}
                </strong>
                .
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 text-sm">
              <div className="rounded-md border border-border bg-muted/60 p-3.5">
                <p className="font-medium text-foreground">
                  Ringkasan dependensi terkait:
                </p>
                <ul className="mt-1.5 list-disc space-y-1 pl-5 text-muted-foreground">
                  <li>
                    Modul ajar: <strong className="text-foreground">{dependencies.modules}</strong>
                  </li>
                  <li>
                    Tujuan Pembelajaran (TP):{" "}
                    <strong className="text-foreground">{dependencies.objectives}</strong>
                  </li>
                </ul>
                {hasDependencies ? (
                  <p className="mt-2 text-xs text-destructive">
                    Seluruh modul dan TP di atas akan ikut disembunyikan bersama
                    proyek ini.
                  </p>
                ) : (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Belum ada modul atau TP yang bergantung pada proyek ini.
                  </p>
                )}
              </div>

              <label className="flex cursor-pointer items-start gap-2.5 text-sm text-foreground">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(event) => setConfirmed(event.target.checked)}
                  className="mt-0.5 size-4 rounded border-border accent-destructive"
                />
                <span>
                  Saya yakin ingin menghapus proyek{" "}
                  <strong className="font-medium">{projectName}</strong> dari
                  workspace aktif.
                </span>
              </label>

              {errorMessage ? (
                <div
                  role="alert"
                  className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                >
                  {errorMessage}
                </div>
              ) : null}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={deleting}
              >
                Batal
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={handleDelete}
                disabled={!confirmed || deleting}
              >
                {deleting ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden="true" />
                    Menghapus...
                  </>
                ) : (
                  "Ya, Hapus Proyek"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
