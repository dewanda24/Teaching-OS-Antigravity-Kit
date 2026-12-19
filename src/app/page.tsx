import Link from "next/link";
import { BookOpen, Layers, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const PILLARS = [
  {
    icon: BookOpen,
    title: "Source-Grounded Curriculum",
    description:
      "Referensi CP, TP, dan ATP terdokumentasi dengan sumber dan versi yang jelas.",
  },
  {
    icon: Layers,
    title: "Connected Learning Design",
    description:
      "Tujuan pembelajaran, modul ajar, aktivitas, dan asesmen terhubung dalam satu proyek.",
  },
  {
    icon: ShieldCheck,
    title: "Teacher in Control",
    description:
      "Guru tetap menjadi pengambil keputusan utama; seluruh draft dapat ditinjau dan disunting.",
  },
] as const;

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col justify-center px-6 py-16">
      <section className="mx-auto max-w-2xl space-y-5 text-center">
        <span className="inline-flex items-center rounded-full border border-border bg-card px-3.5 py-1 text-xs font-medium text-primary shadow-xs">
          Teaching OS · Informatics Teachers
        </span>
        <h1 className="text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          The Operating System for Informatics Teachers
        </h1>
        <p className="text-base leading-relaxed text-muted-foreground">
          Workspace terpadu untuk merancang perangkat pembelajaran Informatika
          SMA/SMK secara sistematis, konsisten secara pedagogis, dan siap
          ekspor.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Button asChild size="lg">
            <Link href="/login">Masuk</Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href="/register">Buat Akun</Link>
          </Button>
        </div>
      </section>

      <section className="mt-14 grid gap-5 sm:grid-cols-3">
        {PILLARS.map(({ icon: Icon, title, description }) => (
          <Card key={title}>
            <CardHeader>
              <div className="mb-2 flex size-10 items-center justify-center rounded-md bg-primary/10 text-primary">
                <Icon className="size-5" aria-hidden="true" />
              </div>
              <CardTitle className="text-base">{title}</CardTitle>
              <CardDescription>{description}</CardDescription>
            </CardHeader>
          </Card>
        ))}
      </section>
    </main>
  );
}
