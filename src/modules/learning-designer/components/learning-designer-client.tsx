"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { SUGGESTED_LEARNING_MODELS } from "@/lib/constants/learning";
import {
  ACTIVITY_STAGES,
  ACTIVITY_STAGE_LABELS,
  ACTIVITY_TYPES,
  ACTIVITY_TYPE_LABELS,
  type ActivityStage,
  type ActivityType,
} from "@/schemas/activity";
import type {
  ActivityDurationSummary,
  ActivityListWithSummary,
  ActivityWithObjectives,
} from "@/services/activities/activity.service";
import type { LearningObjectiveRecord } from "@/services/curriculum/curriculum.service";
import type { ModuleRecord } from "@/services/modules/module.service";
import type { ProjectRecord } from "@/services/projects/project.service";
import { cn } from "@/lib/utils";

interface LearningDesignerClientProps {
  project: ProjectRecord;
  moduleData: ModuleRecord;
  objectives: LearningObjectiveRecord[];
  initialData: ActivityListWithSummary;
}

const SELECT_CLASS_NAME =
  "flex h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function computeLocalSummary(
  items: ActivityWithObjectives[],
  allocationMinutes: number
): ActivityDurationSummary {
  const byStage: Record<ActivityStage, number> = {
    opening: 0,
    core: 0,
    closing: 0,
  };
  let total = 0;
  for (const item of items) {
    const mins = Math.max(0, Number(item.duration_minutes) || 0);
    total += mins;
    byStage[item.stage] += mins;
  }
  return {
    allocation_minutes: allocationMinutes,
    total_minutes: total,
    remaining_minutes: allocationMinutes - total,
    by_stage: byStage,
    status:
      total > allocationMinutes
        ? "over"
        : total === allocationMinutes
          ? "exact"
          : "under",
  };
}

export function LearningDesignerClient({
  project,
  moduleData,
  objectives,
  initialData,
}: LearningDesignerClientProps) {
  const [activities, setActivities] = useState<ActivityWithObjectives[]>(
    initialData.items
  );
  const [stageFilter, setStageFilter] = useState<ActivityStage | "all">("all");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [stage, setStage] = useState<ActivityStage>("core");
  const [activityType, setActivityType] =
    useState<ActivityType>("guided_practice");
  const [durationMinutes, setDurationMinutes] = useState("20");
  const [learningModel, setLearningModel] = useState(
    project.learning_model ?? ""
  );
  const [method, setMethod] = useState("");
  const [mediaResources, setMediaResources] = useState("");
  const [description, setDescription] = useState("");
  const [instructions, setInstructions] = useState("");
  const [saving, setSaving] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [mappingBusyId, setMappingBusyId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const summary = computeLocalSummary(activities, project.allocation_minutes);
  const objectiveMap = new Map(objectives.map((o) => [o.id, o]));
  const mappedObjectiveSet = new Set<string>();
  for (const act of activities) {
    for (const objId of act.objective_ids) {
      mappedObjectiveSet.add(objId);
    }
  }
  const unmappedObjectives = objectives.filter(
    (o) => !mappedObjectiveSet.has(o.id)
  );

  const progressPct =
    summary.allocation_minutes > 0
      ? Math.min(
          100,
          Math.round((summary.total_minutes / summary.allocation_minutes) * 100)
        )
      : 0;

  const visibleActivities =
    stageFilter === "all"
      ? activities
      : activities.filter((act) => act.stage === stageFilter);

  function resetForm() {
    setEditingId(null);
    setTitle("");
    setStage("core");
    setActivityType("guided_practice");
    setDurationMinutes("20");
    setLearningModel(project.learning_model ?? "");
    setMethod("");
    setMediaResources("");
    setDescription("");
    setInstructions("");
  }

  function startEdit(activity: ActivityWithObjectives) {
    setEditingId(activity.id);
    setTitle(activity.title);
    setStage(activity.stage);
    setActivityType(
      (ACTIVITY_TYPES.includes(activity.activity_type as ActivityType)
        ? activity.activity_type
        : "other") as ActivityType
    );
    setDurationMinutes(String(activity.duration_minutes));
    setLearningModel(activity.learning_model ?? "");
    setMethod(activity.method ?? "");
    setMediaResources(activity.media_resources ?? "");
    setDescription(activity.description ?? "");
    setInstructions(activity.instructions);
    setErrorMessage(null);
    setStatusMessage(null);
  }

  async function handleSaveActivity(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setErrorMessage(null);
    setStatusMessage(null);

    const parsedDuration = Number(durationMinutes);
    if (!Number.isInteger(parsedDuration) || parsedDuration < 0) {
      setErrorMessage("Durasi harus berupa bilangan bulat non-negatif (menit).");
      setSaving(false);
      return;
    }

    const payload = {
      title,
      description: description || undefined,
      instructions,
      activity_type: activityType,
      stage,
      learning_model: learningModel || undefined,
      method: method || undefined,
      media_resources: mediaResources || undefined,
      duration_minutes: parsedDuration,
    };

    try {
      const endpoint = editingId
        ? `/api/activities/${editingId}`
        : `/api/modules/${moduleData.id}/activities`;
      const methodHttp = editingId ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method: methodHttp,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = (await res.json()) as {
        success: boolean;
        data?: ActivityWithObjectives;
        error?: { message?: string };
      };

      if (!res.ok || !json.success || !json.data) {
        setErrorMessage(
          json.error?.message ||
            "Gagal menyimpan aktivitas. Periksa kembali kolom wajib Anda."
        );
        return;
      }

      const saved = json.data;
      setActivities((prev) =>
        editingId
          ? prev.map((item) => (item.id === saved.id ? saved : item))
          : [...prev, saved]
      );
      resetForm();
      setStatusMessage(
        editingId
          ? `Aktivitas "${saved.title}" berhasil diperbarui.`
          : `Aktivitas "${saved.title}" berhasil ditambahkan.`
      );
    } catch {
      setErrorMessage(
        "Koneksi terputus saat menyimpan aktivitas. Periksa internet Anda lalu coba lagi."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(activity: ActivityWithObjectives) {
    const confirmed = window.confirm(
      `Hapus aktivitas "${activity.title}" dari modul ini?`
    );
    if (!confirmed) return;

    setDeletingId(activity.id);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const res = await fetch(`/api/activities/${activity.id}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as {
        success: boolean;
        error?: { message?: string };
      };

      if (!res.ok || !json.success) {
        setErrorMessage(json.error?.message || "Gagal menghapus aktivitas.");
        return;
      }

      setActivities((prev) => prev.filter((item) => item.id !== activity.id));
      if (editingId === activity.id) resetForm();
      setStatusMessage(`Aktivitas "${activity.title}" berhasil dihapus.`);
    } catch {
      setErrorMessage("Gagal terhubung ke server saat menghapus aktivitas.");
    } finally {
      setDeletingId(null);
    }
  }

  async function handleMove(activityId: string, direction: -1 | 1) {
    const index = activities.findIndex((item) => item.id === activityId);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= activities.length) return;

    const nextList = [...activities];
    const [moved] = nextList.splice(index, 1);
    nextList.splice(target, 0, moved);

    setReordering(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const res = await fetch(`/api/modules/${moduleData.id}/activities/order`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          activity_ids: nextList.map((item) => item.id),
        }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: ActivityListWithSummary;
        error?: { message?: string };
      };

      if (!res.ok || !json.success || !json.data) {
        setErrorMessage(
          json.error?.message || "Gagal memperbarui urutan aktivitas."
        );
        return;
      }

      setActivities(json.data.items);
      setStatusMessage("Urutan aktivitas berhasil disimpan.");
    } catch {
      setErrorMessage("Gagal terhubung ke server saat mengurutkan aktivitas.");
    } finally {
      setReordering(false);
    }
  }

  async function handleToggleObjective(
    activity: ActivityWithObjectives,
    objectiveId: string
  ) {
    const exists = activity.objective_ids.includes(objectiveId);
    const nextObjectiveIds = exists
      ? activity.objective_ids.filter((id) => id !== objectiveId)
      : [...activity.objective_ids, objectiveId];

    setMappingBusyId(`${activity.id}:${objectiveId}`);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const res = await fetch(`/api/activities/${activity.id}/objectives`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ objective_ids: nextObjectiveIds }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: { activity_id: string; objective_ids: string[] };
        error?: { message?: string };
      };

      if (!res.ok || !json.success || !json.data) {
        setErrorMessage(
          json.error?.message || "Gagal memperbarui pemetaan TP pada aktivitas."
        );
        return;
      }

      const updatedIds = json.data.objective_ids;
      setActivities((prev) =>
        prev.map((item) =>
          item.id === activity.id ? { ...item, objective_ids: updatedIds } : item
        )
      );
      setStatusMessage("Pemetaan aktivitas ↔ TP berhasil diperbarui.");
    } catch {
      setErrorMessage("Gagal terhubung ke server saat memetakan TP.");
    } finally {
      setMappingBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link
            href={`/modules/${moduleData.id}`}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Kembali ke Module Builder
          </Link>
          <h1 className="mt-3 flex items-center gap-2 text-2xl font-semibold tracking-tight text-foreground">
            <Sparkles className="size-6 text-primary" aria-hidden="true" />
            Learning Designer — {moduleData.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Proyek: {project.name} · {project.education_level} Fase{" "}
            {project.phase} Kelas {project.grade} · Alokasi{" "}
            {project.allocation_minutes} menit
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={`/projects/${project.id}/curriculum`}>Kelola TP</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href={`/modules/${moduleData.id}`}>
              <FileText className="size-4" />
              Buka Editor Modul
            </Link>
          </Button>
        </div>
      </header>

      {errorMessage ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {errorMessage}
        </div>
      ) : null}

      {statusMessage ? (
        <div
          role="status"
          className="rounded-lg border border-primary/30 bg-primary/10 px-4 py-3 text-sm text-foreground"
        >
          {statusMessage}
        </div>
      ) : null}

      {/* Ringkasan Durasi vs Alokasi Proyek (P6-T3) */}
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Clock className="size-4 text-primary" aria-hidden="true" />
                Ringkasan Alokasi Waktu
              </CardTitle>
              <Badge
                variant={
                  summary.status === "over"
                    ? "destructive"
                    : summary.status === "exact"
                      ? "secondary"
                      : "default"
                }
              >
                {summary.status === "over"
                  ? `Melebihi ${Math.abs(summary.remaining_minutes)} menit`
                  : summary.status === "exact"
                    ? "Pas sesuai alokasi"
                    : `Sisa ${summary.remaining_minutes} menit`}
              </Badge>
            </div>
            <CardDescription>
              Total terpakai:{" "}
              <strong className="text-foreground">
                {summary.total_minutes} menit
              </strong>{" "}
              dari target{" "}
              <strong className="text-foreground">
                {summary.allocation_minutes} menit
              </strong>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  "h-full transition-all",
                  summary.status === "over"
                    ? "bg-destructive"
                    : summary.status === "exact"
                      ? "bg-secondary"
                      : "bg-primary"
                )}
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="grid grid-cols-3 gap-3 text-sm">
              {ACTIVITY_STAGES.map((s) => (
                <div
                  key={s}
                  className="rounded-lg border border-border bg-background/60 p-3"
                >
                  <p className="text-xs text-muted-foreground">
                    {ACTIVITY_STAGE_LABELS[s]}
                  </p>
                  <p className="mt-0.5 text-lg font-semibold text-foreground">
                    {summary.by_stage[s]} mnt
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Status Ketercakupan TP (P6-T4) */}
        <Card className="lg:col-span-4">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Cakupan TP Proyek</CardTitle>
            <CardDescription>
              {objectives.length === 0
                ? "Belum ada TP di proyek ini."
                : `${objectives.length - unmappedObjectives.length}/${objectives.length} TP sudah memiliki aktivitas`}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {objectives.length === 0 ? (
              <p className="text-muted-foreground">
                Tambahkan TP terlebih dahulu agar aktivitas dapat dipetakan
                (persiapan RULE-003).
              </p>
            ) : unmappedObjectives.length === 0 ? (
              <div className="flex items-start gap-2 rounded-md border border-secondary/30 bg-secondary/10 p-3 text-foreground">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-secondary" />
                <span>Seluruh TP proyek sudah terhubung dengan aktivitas.</span>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-start gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 p-2.5 text-foreground">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
                  <span>
                    {unmappedObjectives.length} TP belum memiliki aktivitas:
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {unmappedObjectives.map((tp) => (
                    <Badge key={tp.id} variant="outline">
                      {tp.code}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Form Tambah / Edit Aktivitas */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {editingId ? "Edit Aktivitas Pembelajaran" : "Tambah Aktivitas Baru"}
          </CardTitle>
          <CardDescription>
            Tentukan tahap kegiatan, instruksi yang jelas (RULE-007), metode,
            media (mendukung skenario plugged maupun unplugged), dan durasi.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveActivity} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="act_title">Judul Aktivitas</Label>
                <Input
                  id="act_title"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Eksplorasi Analogi Kotak Berlabel (Variabel)"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="act_stage">Tahap Kegiatan</Label>
                <select
                  id="act_stage"
                  className={SELECT_CLASS_NAME}
                  value={stage}
                  onChange={(e) => setStage(e.target.value as ActivityStage)}
                >
                  {ACTIVITY_STAGES.map((s) => (
                    <option key={s} value={s}>
                      {ACTIVITY_STAGE_LABELS[s]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="act_duration">Durasi (menit)</Label>
                <Input
                  id="act_duration"
                  type="number"
                  min={0}
                  max={10000}
                  required
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="act_type">Jenis Aktivitas</Label>
                <select
                  id="act_type"
                  className={SELECT_CLASS_NAME}
                  value={activityType}
                  onChange={(e) =>
                    setActivityType(e.target.value as ActivityType)
                  }
                >
                  {ACTIVITY_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {ACTIVITY_TYPE_LABELS[t]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="act_model">Model Pembelajaran (Opsional)</Label>
                <Input
                  id="act_model"
                  list="activity-model-suggestions"
                  value={learningModel}
                  onChange={(e) => setLearningModel(e.target.value)}
                  placeholder="Mis. Problem Based Learning"
                />
                <datalist id="activity-model-suggestions">
                  {SUGGESTED_LEARNING_MODELS.map((m) => (
                    <option key={m} value={m} />
                  ))}
                </datalist>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="act_method">Metode (Opsional)</Label>
                <Input
                  id="act_method"
                  value={method}
                  onChange={(e) => setMethod(e.target.value)}
                  placeholder="Diskusi, demonstrasi, praktik"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="act_media">Media / Sumber (Opsional)</Label>
                <Input
                  id="act_media"
                  value={mediaResources}
                  onChange={(e) => setMediaResources(e.target.value)}
                  placeholder="Kartu unplugged, proyektor, laptop"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="act_description">
                Ringkasan / Tujuan Aktivitas (Opsional)
              </Label>
              <Textarea
                id="act_description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Gambaran singkat fokus pembelajaran pada aktivitas ini..."
                className="min-h-18"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="act_instructions">
                Instruksi Langkah Pelaksanaan (Wajib)
              </Label>
              <Textarea
                id="act_instructions"
                required
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="Tuliskan langkah konkret yang dilakukan guru dan peserta didik..."
              />
            </div>

            <div className="flex justify-end gap-2">
              {editingId ? (
                <Button type="button" variant="outline" onClick={resetForm}>
                  Batal Edit
                </Button>
              ) : null}
              <Button type="submit" disabled={saving}>
                {saving ? (
                  <>
                    <Loader2 className="animate-spin" />
                    Menyimpan...
                  </>
                ) : editingId ? (
                  "Perbarui Aktivitas"
                ) : (
                  <>
                    <Plus />
                    Tambah Aktivitas
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Daftar Aktivitas & Pemetaan TP */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-foreground">
            Rangkaian Aktivitas ({activities.length})
          </h2>
          <div className="flex flex-wrap gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={stageFilter === "all" ? "secondary" : "outline"}
              onClick={() => setStageFilter("all")}
            >
              Semua ({activities.length})
            </Button>
            {ACTIVITY_STAGES.map((s) => (
              <Button
                key={s}
                type="button"
                size="sm"
                variant={stageFilter === s ? "secondary" : "outline"}
                onClick={() => setStageFilter(s)}
              >
                {ACTIVITY_STAGE_LABELS[s]} (
                {activities.filter((a) => a.stage === s).length})
              </Button>
            ))}
          </div>
        </div>

        {visibleActivities.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-sm text-muted-foreground">
              {activities.length === 0
                ? "Belum ada aktivitas pembelajaran di modul ini. Tambahkan aktivitas pertama melalui formulir di atas."
                : "Tidak ada aktivitas pada tahap yang dipilih."}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {visibleActivities.map((activity) => {
              const globalIndex = activities.findIndex(
                (item) => item.id === activity.id
              );
              const isDeleting = deletingId === activity.id;
              return (
                <Card key={activity.id}>
                  <CardHeader className="pb-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="outline">
                            #{activity.sequence_number}
                          </Badge>
                          <Badge
                            variant={
                              activity.stage === "opening"
                                ? "default"
                                : activity.stage === "core"
                                  ? "secondary"
                                  : "accent"
                            }
                          >
                            {ACTIVITY_STAGE_LABELS[activity.stage]}
                          </Badge>
                          <Badge variant="muted">
                            {activity.duration_minutes} menit
                          </Badge>
                          <Badge variant="outline">
                            {ACTIVITY_TYPE_LABELS[
                              activity.activity_type as ActivityType
                            ] ?? activity.activity_type}
                          </Badge>
                        </div>
                        <CardTitle className="text-base">
                          {activity.title}
                        </CardTitle>
                      </div>

                      <div className="flex flex-wrap items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={reordering || globalIndex === 0}
                          onClick={() => handleMove(activity.id, -1)}
                          aria-label={`Naikkan urutan ${activity.title}`}
                        >
                          <ArrowUp className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={
                            reordering ||
                            globalIndex === activities.length - 1
                          }
                          onClick={() => handleMove(activity.id, 1)}
                          aria-label={`Turunkan urutan ${activity.title}`}
                        >
                          <ArrowDown className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => startEdit(activity)}
                        >
                          <Pencil className="size-3.5" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          disabled={isDeleting}
                          onClick={() => handleDelete(activity)}
                        >
                          {isDeleting ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="size-3.5" />
                          )}
                          Hapus
                        </Button>
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-3 text-sm">
                    {activity.description ? (
                      <p className="text-muted-foreground">
                        {activity.description}
                      </p>
                    ) : null}

                    <div className="rounded-md border border-border bg-muted/30 p-3">
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Instruksi Pelaksanaan
                      </p>
                      <p className="mt-1 whitespace-pre-line leading-relaxed text-foreground">
                        {activity.instructions}
                      </p>
                    </div>

                    {activity.learning_model ||
                    activity.method ||
                    activity.media_resources ? (
                      <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
                        {activity.learning_model ? (
                          <span>
                            Model:{" "}
                            <strong className="text-foreground">
                              {activity.learning_model}
                            </strong>
                          </span>
                        ) : null}
                        {activity.method ? (
                          <span>
                            Metode:{" "}
                            <strong className="text-foreground">
                              {activity.method}
                            </strong>
                          </span>
                        ) : null}
                        {activity.media_resources ? (
                          <span>
                            Media:{" "}
                            <strong className="text-foreground">
                              {activity.media_resources}
                            </strong>
                          </span>
                        ) : null}
                      </div>
                    ) : null}

                    {/* Pemetaan Aktivitas <-> TP (P6-T4) */}
                    <div className="space-y-2 border-t border-border pt-3">
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Pemetaan ke Tujuan Pembelajaran (TP)
                      </p>
                      {objectives.length === 0 ? (
                        <p className="text-xs text-muted-foreground">
                          Belum ada TP pada proyek ini untuk dipetakan.
                        </p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {objectives.map((tp) => {
                            const checked = activity.objective_ids.includes(
                              tp.id
                            );
                            const busy =
                              mappingBusyId === `${activity.id}:${tp.id}`;
                            return (
                              <Button
                                key={tp.id}
                                type="button"
                                size="sm"
                                variant={checked ? "secondary" : "outline"}
                                disabled={busy}
                                onClick={() =>
                                  handleToggleObjective(activity, tp.id)
                                }
                                title={
                                  objectiveMap.get(tp.id)?.description ?? ""
                                }
                              >
                                {busy ? (
                                  <Loader2 className="size-3.5 animate-spin" />
                                ) : null}
                                {checked ? "✓ " : "+ "}
                                {tp.code}
                              </Button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
