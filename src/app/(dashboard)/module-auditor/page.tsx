import Link from "next/link";
import { redirect } from "next/navigation";
import { FolderKanban, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { MODULE_STATUS_LABELS } from "@/schemas/module";
import { listRecentModulesForUser } from "@/services/modules/module.service";
import { getAuthenticatedUser } from "@/services/supabase/server";

export default async function ModuleAuditorIndexPage() {
  const { supabase, user } = await getAuthenticatedUser();
  if (!user) {
    redirect("/login");
  }

  const modules = await listRecentModulesForUser(supabase, user.id, 30).catch(
    () => []
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Module Auditor
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Pilih modul ajar untuk memeriksa kelengkapan komponen, keselarasan
            TP dengan aktivitas dan asesmen, alokasi waktu, serta kejelasan
            instruksi.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href="/modules">
            <FolderKanban aria-hidden="true" />
            Lihat Module Builder
          </Link>
        </Button>
      </header>

      {modules.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <ShieldCheck
              className="mb-3 size-10 text-muted-foreground"
              aria-hidden="true"
            />
            <h2 className="text-base font-semibold text-foreground">
              Belum ada modul ajar untuk diaudit
            </h2>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Buat proyek dan modul ajar terlebih dahulu agar Anda dapat
              menjalankan audit konsistensi pedagogis.
            </p>
            <Button asChild className="mt-5">
              <Link href="/projects">Buka Proyek Saya</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {modules.map((mod) => (
            <Link
              key={mod.id}
              href={`/modules/${mod.id}/audit`}
              className="group block"
            >
              <Card className="h-full transition-colors group-hover:border-primary/40">
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-base group-hover:text-primary">
                      {mod.title}
                    </CardTitle>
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
                    Proyek: {mod.project_name} · Versi v{mod.version_number}
                  </CardDescription>
                </CardHeader>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
