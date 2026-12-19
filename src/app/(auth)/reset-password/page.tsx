"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  resetPasswordSchema,
  type ResetPasswordInput,
} from "@/schemas/auth";
import { createSupabaseBrowserClient } from "@/services/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirm_password: "" },
  });

  async function onSubmit(values: ResetPasswordInput) {
    setServerError(null);
    setSuccessMessage(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.updateUser({
        password: values.password,
      });

      if (error) {
        setServerError(
          "Gagal memperbarui kata sandi. Pastikan Anda membuka halaman ini dari tautan pemulihan terbaru di email."
        );
        return;
      }

      setSuccessMessage("Kata sandi berhasil diperbarui. Mengalihkan ke dashboard...");
      router.push("/dashboard");
      router.refresh();
    } catch {
      setServerError(
        "Gagal terhubung ke layanan autentikasi. Coba kembali beberapa saat lagi."
      );
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Atur Ulang Kata Sandi</CardTitle>
        <CardDescription>
          Masukkan kata sandi baru minimal 8 karakter untuk akun Anda.
        </CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <CardContent className="space-y-4">
          {serverError ? (
            <div
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
            >
              {serverError}
            </div>
          ) : null}

          {successMessage ? (
            <div
              role="status"
              className="rounded-md border border-primary/30 bg-primary/10 px-3.5 py-2.5 text-sm text-foreground"
            >
              {successMessage}
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="password">Kata Sandi Baru</Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              placeholder="Minimal 8 karakter"
              aria-invalid={Boolean(errors.password)}
              {...register("password")}
            />
            {errors.password ? (
              <p className="text-xs text-destructive">
                {errors.password.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="confirm_password">Konfirmasi Kata Sandi Baru</Label>
            <Input
              id="confirm_password"
              type="password"
              autoComplete="new-password"
              placeholder="Ulangi kata sandi baru"
              aria-invalid={Boolean(errors.confirm_password)}
              {...register("confirm_password")}
            />
            {errors.confirm_password ? (
              <p className="text-xs text-destructive">
                {errors.confirm_password.message}
              </p>
            ) : null}
          </div>
        </CardContent>

        <CardFooter className="flex flex-col gap-3">
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="animate-spin" aria-hidden="true" />
                Menyimpan...
              </>
            ) : (
              "Simpan Kata Sandi Baru"
            )}
          </Button>
          <p className="text-center text-sm text-muted-foreground">
            <Link
              href="/login"
              className="font-medium text-primary hover:underline"
            >
              Kembali ke halaman masuk
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}
