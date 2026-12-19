"use client";

import { useState } from "react";
import Link from "next/link";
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
  forgotPasswordSchema,
  type ForgotPasswordInput,
} from "@/schemas/auth";
import { createSupabaseBrowserClient } from "@/services/supabase/client";

export default function ForgotPasswordPage() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  async function onSubmit(values: ForgotPasswordInput) {
    setServerError(null);
    setSuccessMessage(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=/reset-password`;
      const { error } = await supabase.auth.resetPasswordForEmail(
        values.email,
        { redirectTo }
      );

      if (error) {
        setServerError(
          "Permintaan atur ulang kata sandi gagal diproses. Coba kembali beberapa saat lagi."
        );
        return;
      }

      setSuccessMessage(
        "Jika email terdaftar, tautan untuk mengatur ulang kata sandi telah dikirim ke kotak masuk Anda."
      );
    } catch {
      setServerError(
        "Gagal terhubung ke layanan autentikasi. Periksa koneksi Anda dan coba lagi."
      );
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Lupa Kata Sandi</CardTitle>
        <CardDescription>
          Masukkan email akun Anda untuk menerima tautan pemulihan kata sandi.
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
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="guru@sekolah.sch.id"
              aria-invalid={Boolean(errors.email)}
              {...register("email")}
            />
            {errors.email ? (
              <p className="text-xs text-destructive">{errors.email.message}</p>
            ) : null}
          </div>
        </CardContent>

        <CardFooter className="flex flex-col gap-3">
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="animate-spin" aria-hidden="true" />
                Mengirim...
              </>
            ) : (
              "Kirim Tautan Pemulihan"
            )}
          </Button>
          <p className="text-center text-sm text-muted-foreground">
            Ingat kata sandi Anda?{" "}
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
