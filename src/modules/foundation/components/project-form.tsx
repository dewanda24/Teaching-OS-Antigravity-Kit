"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Info, Loader2 } from "lucide-react";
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
  EDUCATION_LEVELS,
  GRADES,
  PHASES,
  PROJECT_STATUSES,
  PROJECT_STATUS_LABELS,
  SUGGESTED_LEARNING_MODELS,
} from "@/lib/constants/learning";
import {
  createProjectSchema,
  type CreateProjectInput,
} from "@/schemas/project";

interface CurriculumVersionOption {
  id: string;
  name: string;
  version: string;
  created_by: string | null;
}

interface ProjectFormProps {
  mode: "create" | "edit";
  projectId?: string;
  initialValues?: CreateProjectInput;
  curriculumVersions?: CurriculumVersionOption[];
}

const SELECT_CLASS_NAME =
  "flex h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";

export function ProjectForm({
  mode,
  projectId,
  initialValues,
  curriculumVersions = [],
}: ProjectFormProps) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<CreateProjectInput>({
    resolver: zodResolver(createProjectSchema),
    defaultValues: initialValues ?? {
      name: "",
      description: "",
      education_level: "SMA",
      phase: "E",
      grade: "X",
      subject: "Informatika",
      topic: "",
      allocation_minutes: 90,
      status: "draft",
      learner_characteristics: "",
      learning_model: "",
      facilities: "",
      curriculum_version_id: "",
    },
  });

  const selectedLevel = useWatch({ control, name: "education_level" });

  async function onSubmit(values: CreateProjectInput) {
    setServerError(null);
    setSavedMessage(null);

    const endpoint =
      mode === "create" ? "/api/projects" : `/api/projects/${projectId}`;
    const method = mode === "create" ? "POST" : "PATCH";

    try {
      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      const payload = (await response.json()) as {
        success: boolean;
        data?: { id?: string };
        error?: { message?: string };
      };

      if (!response.ok || !payload.success) {
        setServerError(
          payload.error?.message ||
            "Gagal menyimpan proyek. Periksa kembali isian Anda lalu coba lagi."
        );
        return;
      }

      if (mode === "create" && payload.data?.id) {
        router.push(`/projects/${payload.data.id}`);
        router.refresh();
        return;
      }

      setSavedMessage("Perubahan proyek berhasil disimpan.");
      router.refresh();
    } catch {
      setServerError(
        "Tidak dapat terhubung ke server. Periksa koneksi internet Anda lalu coba lagi."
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
          <CardTitle>Identitas Pembelajaran</CardTitle>
          <CardDescription>
            Data inti proyek yang menjadi sumber bersama untuk CP/TP, modul
            ajar, aktivitas, asesmen, dan audit.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="name">Nama Proyek</Label>
            <Input
              id="name"
              placeholder="Contoh: Modul Variabel & Tipe Data — Kelas X"
              aria-invalid={Boolean(errors.name)}
              {...register("name")}
            />
            {errors.name ? (
              <p className="text-xs text-destructive">{errors.name.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="education_level">Jenjang Pendidikan</Label>
            <select
              id="education_level"
              className={SELECT_CLASS_NAME}
              aria-invalid={Boolean(errors.education_level)}
              {...register("education_level")}
            >
              {EDUCATION_LEVELS.map((level) => (
                <option key={level} value={level}>
                  {level}
                </option>
              ))}
            </select>
            {errors.education_level ? (
              <p className="text-xs text-destructive">
                {errors.education_level.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="phase">Fase Kurikulum</Label>
            <select
              id="phase"
              className={SELECT_CLASS_NAME}
              aria-invalid={Boolean(errors.phase)}
              {...register("phase")}
            >
              {PHASES.map((phase) => (
                <option key={phase} value={phase}>
                  Fase {phase}
                </option>
              ))}
            </select>
            {errors.phase ? (
              <p className="text-xs text-destructive">{errors.phase.message}</p>
            ) : null}
          </div>

          {selectedLevel === "SMK" ? (
            <div className="flex items-start gap-2.5 rounded-md border border-secondary/30 bg-secondary/10 px-3.5 py-2.5 text-xs text-foreground sm:col-span-2">
              <Info className="mt-0.5 size-4 shrink-0 text-secondary" aria-hidden="true" />
              <p>
                Catatan kurikulum: data CP resmi yang tersedia saat ini mencakup
                jenjang SMA. Untuk proyek SMK, Anda dapat memasukkan CP secara
                mandiri di Curriculum Hub (Phase 3).
              </p>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="grade">Kelas</Label>
            <select
              id="grade"
              className={SELECT_CLASS_NAME}
              aria-invalid={Boolean(errors.grade)}
              {...register("grade")}
            >
              {GRADES.map((grade) => (
                <option key={grade} value={grade}>
                  Kelas {grade}
                </option>
              ))}
            </select>
            {errors.grade ? (
              <p className="text-xs text-destructive">{errors.grade.message}</p>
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
            <Label htmlFor="topic">Materi / Topik Utama</Label>
            <Input
              id="topic"
              placeholder="Contoh: Konsep Variabel dalam Pemrograman"
              aria-invalid={Boolean(errors.topic)}
              {...register("topic")}
            />
            {errors.topic ? (
              <p className="text-xs text-destructive">{errors.topic.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="allocation_minutes">Alokasi Waktu (menit)</Label>
            <Input
              id="allocation_minutes"
              type="number"
              min={1}
              max={10000}
              placeholder="90"
              aria-invalid={Boolean(errors.allocation_minutes)}
              {...register("allocation_minutes", { valueAsNumber: true })}
            />
            {errors.allocation_minutes ? (
              <p className="text-xs text-destructive">
                {errors.allocation_minutes.message}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Contoh: 2 JP SMA = 90 menit.
              </p>
            )}
          </div>

          {mode === "edit" ? (
            <div className="space-y-1.5">
              <Label htmlFor="status">Status Proyek</Label>
              <select
                id="status"
                className={SELECT_CLASS_NAME}
                aria-invalid={Boolean(errors.status)}
                {...register("status")}
              >
                {PROJECT_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {PROJECT_STATUS_LABELS[status]}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="curriculum_version_id">
              Kurikulum Acuan (Opsional)
            </Label>
            <select
              id="curriculum_version_id"
              className={SELECT_CLASS_NAME}
              aria-invalid={Boolean(errors.curriculum_version_id)}
              {...register("curriculum_version_id")}
            >
              <option value="">— Belum memilih versi kurikulum —</option>
              {curriculumVersions.map((cv) => (
                <option key={cv.id} value={cv.id}>
                  {cv.name} ({cv.version}) —{" "}
                  {cv.created_by === null ? "Resmi" : "Pribadi"}
                </option>
              ))}
            </select>
            {errors.curriculum_version_id ? (
              <p className="text-xs text-destructive">
                {errors.curriculum_version_id.message}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Tambah atau kelola versi kurikulum &amp; CP di menu Curriculum
                Hub.
              </p>
            )}
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="description">Deskripsi Singkat (Opsional)</Label>
            <Textarea
              id="description"
              placeholder="Ringkasan fokus pertemuan atau catatan konteks kelas"
              aria-invalid={Boolean(errors.description)}
              {...register("description")}
            />
            {errors.description ? (
              <p className="text-xs text-destructive">
                {errors.description.message}
              </p>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Konteks Pembelajaran (Opsional)</CardTitle>
          <CardDescription>
            Membantu penyusunan modul ajar, aktivitas plugged/unplugged, dan
            rekomendasi AI agar sesuai kondisi nyata kelas Anda.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="learning_model">Model / Pendekatan Pembelajaran</Label>
            <Input
              id="learning_model"
              list="learning-model-suggestions"
              placeholder="Pilih saran atau ketik model pembelajaran lain"
              aria-invalid={Boolean(errors.learning_model)}
              {...register("learning_model")}
            />
            <datalist id="learning-model-suggestions">
              {SUGGESTED_LEARNING_MODELS.map((model) => (
                <option key={model} value={model} />
              ))}
            </datalist>
            {errors.learning_model ? (
              <p className="text-xs text-destructive">
                {errors.learning_model.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="learner_characteristics">
              Karakteristik Peserta Didik
            </Label>
            <Textarea
              id="learner_characteristics"
              placeholder="Contoh: Peserta didik kelas X heterogen, sebagian besar baru mengenal algoritma dan pseudocode."
              aria-invalid={Boolean(errors.learner_characteristics)}
              {...register("learner_characteristics")}
            />
            {errors.learner_characteristics ? (
              <p className="text-xs text-destructive">
                {errors.learner_characteristics.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="facilities">Sarana &amp; Prasarana</Label>
            <Textarea
              id="facilities"
              placeholder="Contoh: Papan tulis, proyektor, lab komputer 18 unit (atau mode unplugged tanpa komputer)."
              aria-invalid={Boolean(errors.facilities)}
              {...register("facilities")}
            />
            {errors.facilities ? (
              <p className="text-xs text-destructive">
                {errors.facilities.message}
              </p>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-end gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push("/projects")}
        >
          Batal
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className="animate-spin" aria-hidden="true" />
              Menyimpan...
            </>
          ) : mode === "create" ? (
            "Buat Proyek"
          ) : (
            "Simpan Perubahan"
          )}
        </Button>
      </div>
    </form>
  );
}
