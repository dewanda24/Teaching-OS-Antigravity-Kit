"use client";

import { useRef, useState } from "react";
import { ImageIcon, Loader2, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface SchoolLogoUploaderProps {
  initialLogoUrl: string | null;
}

export function SchoolLogoUploader({
  initialLogoUrl,
}: SchoolLogoUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(initialLogoUrl);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/profile/logo", {
        method: "POST",
        body: formData,
      });
      const json = (await response.json()) as {
        success: boolean;
        data?: { signed_url: string | null };
        error?: { message?: string };
      };

      if (!response.ok || !json.success) {
        setErrorMessage(
          json.error?.message || "Gagal mengunggah logo sekolah."
        );
        return;
      }

      setLogoUrl(json.data?.signed_url ?? null);
      setStatusMessage("Logo sekolah berhasil diperbarui.");
    } catch {
      setErrorMessage("Koneksi terputus saat mengunggah logo.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function handleDelete() {
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const response = await fetch("/api/profile/logo", { method: "DELETE" });
      const json = (await response.json()) as {
        success: boolean;
        error?: { message?: string };
      };
      if (!response.ok || !json.success) {
        setErrorMessage(json.error?.message || "Gagal menghapus logo.");
        return;
      }
      setLogoUrl(null);
      setStatusMessage("Logo sekolah berhasil dihapus.");
    } catch {
      setErrorMessage("Koneksi terputus saat menghapus logo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Logo Sekolah</CardTitle>
        <CardDescription>
          Digunakan di kop dokumen ekspor DOCX dan PDF (PNG atau JPEG disarankan
          agar muncul di kedua format; maks. 2 MB, disimpan privat).
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {errorMessage ? (
          <p role="alert" className="text-xs text-destructive">
            {errorMessage}
          </p>
        ) : null}
        {statusMessage ? (
          <p role="status" className="text-xs text-primary">
            {statusMessage}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-4">
          <div className="flex size-20 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted/40">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logoUrl}
                alt="Logo sekolah saat ini"
                className="h-full w-full object-contain p-1"
              />
            ) : (
              <ImageIcon
                className="size-8 text-muted-foreground"
                aria-hidden="true"
              />
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              onChange={handleFileChange}
              aria-label="Pilih file logo sekolah"
            />
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
            >
              {busy ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Upload className="size-4" aria-hidden="true" />
              )}
              <span>{logoUrl ? "Ganti Logo" : "Unggah Logo"}</span>
            </Button>

            {logoUrl ? (
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={handleDelete}
              >
                <Trash2 className="size-4" aria-hidden="true" />
                <span>Hapus Logo</span>
              </Button>
            ) : null}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
