"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Loader2 } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import {
  profileUpdateSchema,
  type ProfileUpdateInput,
} from "@/schemas/profile";

interface ProfileFormProps {
  email: string;
  initialValues: ProfileUpdateInput;
}

export function ProfileForm({ email, initialValues }: ProfileFormProps) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ProfileUpdateInput>({
    resolver: zodResolver(profileUpdateSchema),
    defaultValues: initialValues,
  });

  async function onSubmit(values: ProfileUpdateInput) {
    setServerError(null);
    setSavedMessage(null);

    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      const payload = (await response.json()) as {
        success: boolean;
        error?: { message?: string };
      };

      if (!response.ok || !payload.success) {
        setServerError(
          payload.error?.message ||
            "Gagal menyimpan perubahan profil. Periksa kembali isian Anda."
        );
        return;
      }

      setSavedMessage("Perubahan profil dan identitas sekolah berhasil disimpan.");
      router.refresh();
    } catch {
      setServerError(
        "Tidak dapat menghubungi server. Periksa koneksi internet Anda lalu coba lagi."
      );
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
      {serverError ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {serverError}
        </div>
      ) : null}

      {savedMessage ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/10 px-4 py-3 text-sm text-foreground"
        >
          <CheckCircle2 className="size-4 shrink-0 text-primary" aria-hidden="true" />
          <span>{savedMessage}</span>
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Identitas Pendidik</CardTitle>
          <CardDescription>
            Informasi dasar akun guru Informatika yang tampil di workspace.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="account_email">Email Akun</Label>
            <Input id="account_email" value={email} disabled readOnly />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="full_name">Nama Lengkap</Label>
            <Input
              id="full_name"
              placeholder="Contoh: Budi Santoso, S.Kom."
              aria-invalid={Boolean(errors.full_name)}
              {...register("full_name")}
            />
            {errors.full_name ? (
              <p className="text-xs text-destructive">
                {errors.full_name.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="subject">Mata Pelajaran</Label>
            <Input
              id="subject"
              placeholder="Informatika"
              aria-invalid={Boolean(errors.subject)}
              {...register("subject")}
            />
            {errors.subject ? (
              <p className="text-xs text-destructive">
                {errors.subject.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="institution">Institusi / Unit Kerja</Label>
            <Input
              id="institution"
              placeholder="Contoh: SMA Negeri 1 Bandung"
              aria-invalid={Boolean(errors.institution)}
              {...register("institution")}
            />
            {errors.institution ? (
              <p className="text-xs text-destructive">
                {errors.institution.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="teacher_nip">NIP / NUPTK (Opsional)</Label>
            <Input
              id="teacher_nip"
              placeholder="Untuk bagian tanda tangan dokumen"
              aria-invalid={Boolean(errors.teacher_nip)}
              {...register("teacher_nip")}
            />
            {errors.teacher_nip ? (
              <p className="text-xs text-destructive">
                {errors.teacher_nip.message}
              </p>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Identitas Sekolah (Ekspor Dokumen)</CardTitle>
          <CardDescription>
            Digunakan pada kop, header/footer, dan halaman pengesahan saat
            ekspor modul ajar ke DOCX dan PDF.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="school_name">Nama Sekolah</Label>
            <Input
              id="school_name"
              placeholder="Contoh: SMA Negeri 1 Bandung"
              aria-invalid={Boolean(errors.school_name)}
              {...register("school_name")}
            />
            {errors.school_name ? (
              <p className="text-xs text-destructive">
                {errors.school_name.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="principal_name">
              Nama Kepala Sekolah (Opsional)
            </Label>
            <Input
              id="principal_name"
              placeholder="Untuk kolom pengesahan modul ajar"
              aria-invalid={Boolean(errors.principal_name)}
              {...register("principal_name")}
            />
            {errors.principal_name ? (
              <p className="text-xs text-destructive">
                {errors.principal_name.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="school_address">Alamat Sekolah</Label>
            <Textarea
              id="school_address"
              placeholder="Jalan, Kecamatan, Kabupaten/Kota, Kode Pos"
              aria-invalid={Boolean(errors.school_address)}
              {...register("school_address")}
            />
            {errors.school_address ? (
              <p className="text-xs text-destructive">
                {errors.school_address.message}
              </p>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-end gap-3">
        <Button type="submit" disabled={isSubmitting || !isDirty}>
          {isSubmitting ? (
            <>
              <Loader2 className="animate-spin" aria-hidden="true" />
              Menyimpan...
            </>
          ) : (
            "Simpan Perubahan"
          )}
        </Button>
      </div>
    </form>
  );
}
