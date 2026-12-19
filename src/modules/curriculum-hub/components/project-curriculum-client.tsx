"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  ListOrdered,
  Loader2,
  Pencil,
  Plus,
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
import type {
  LearningObjectiveRecord,
  LearningOutcomeRecord,
  LearningPathwayItemRecord,
  LearningPathwayRecord,
} from "@/services/curriculum/curriculum.service";
import type { ProjectRecord } from "@/services/projects/project.service";

interface ProjectCurriculumClientProps {
  project: ProjectRecord;
  availableOutcomes: LearningOutcomeRecord[];
  initialObjectives: LearningObjectiveRecord[];
  initialPathways: LearningPathwayRecord[];
}

const SELECT_CLASS_NAME =
  "flex h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function ProjectCurriculumClient({
  project,
  availableOutcomes,
  initialObjectives,
  initialPathways,
}: ProjectCurriculumClientProps) {
  const [objectives, setObjectives] =
    useState<LearningObjectiveRecord[]>(initialObjectives);
  const [pathways, setPathways] =
    useState<LearningPathwayRecord[]>(initialPathways);
  const [selectedPathwayId, setSelectedPathwayId] = useState<string | null>(
    initialPathways[0]?.id ?? null
  );

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Form TP
  const [editingObjectiveId, setEditingObjectiveId] = useState<string | null>(
    null
  );
  const [tpOutcomeId, setTpOutcomeId] = useState(
    availableOutcomes[0]?.id ?? ""
  );
  const [tpCode, setTpCode] = useState("");
  const [tpDescription, setTpDescription] = useState("");
  const [savingObjective, setSavingObjective] = useState(false);
  const [reorderingTp, setReorderingTp] = useState(false);

  // Form ATP
  const [pathwayName, setPathwayName] = useState("");
  const [pathwayDescription, setPathwayDescription] = useState("");
  const [creatingPathway, setCreatingPathway] = useState(false);
  const [savingPathwayItems, setSavingPathwayItems] = useState(false);

  const outcomeMap = new Map(availableOutcomes.map((o) => [o.id, o]));
  const objectiveMap = new Map(objectives.map((o) => [o.id, o]));

  const selectedPathway =
    pathways.find((p) => p.id === selectedPathwayId) ?? null;

  function resetTpForm() {
    setEditingObjectiveId(null);
    setTpCode("");
    setTpDescription("");
    setTpOutcomeId(availableOutcomes[0]?.id ?? "");
  }

  function startEditTp(obj: LearningObjectiveRecord) {
    setEditingObjectiveId(obj.id);
    setTpOutcomeId(obj.learning_outcome_id);
    setTpCode(obj.code);
    setTpDescription(obj.description);
  }

  async function handleSaveObjective(event: React.FormEvent) {
    event.preventDefault();
    setSavingObjective(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const endpoint = editingObjectiveId
        ? `/api/objectives/${editingObjectiveId}`
        : `/api/projects/${project.id}/objectives`;
      const method = editingObjectiveId ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          learning_outcome_id: tpOutcomeId,
          code: tpCode,
          description: tpDescription,
        }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: LearningObjectiveRecord;
        error?: { message?: string };
      };

      if (!res.ok || !json.success || !json.data) {
        setErrorMessage(
          json.error?.message || "Gagal menyimpan Tujuan Pembelajaran (TP)."
        );
        return;
      }

      const saved = json.data;
      setObjectives((prev) =>
        editingObjectiveId
          ? prev.map((item) => (item.id === saved.id ? saved : item))
          : [...prev, saved]
      );
      resetTpForm();
      setStatusMessage(
        editingObjectiveId
          ? `TP ${saved.code} berhasil diperbarui.`
          : `TP ${saved.code} berhasil ditambahkan.`
      );
    } catch {
      setErrorMessage("Gagal terhubung ke server saat menyimpan TP.");
    } finally {
      setSavingObjective(false);
    }
  }

  async function handleToggleApproval(obj: LearningObjectiveRecord) {
    setErrorMessage(null);
    setStatusMessage(null);
    const nextStatus =
      obj.approval_status === "approved" ? "draft" : "approved";

    try {
      const res = await fetch(`/api/objectives/${obj.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approval_status: nextStatus }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: LearningObjectiveRecord;
        error?: { message?: string };
      };
      if (!res.ok || !json.success || !json.data) {
        setErrorMessage(
          json.error?.message || "Gagal memperbarui status persetujuan TP."
        );
        return;
      }
      const saved = json.data;
      setObjectives((prev) =>
        prev.map((item) => (item.id === saved.id ? saved : item))
      );
      setStatusMessage(
        nextStatus === "approved"
          ? `TP ${saved.code} disetujui.`
          : `TP ${saved.code} dikembalikan ke draft.`
      );
    } catch {
      setErrorMessage("Gagal terhubung ke server.");
    }
  }

  async function handleDeleteObjective(obj: LearningObjectiveRecord) {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/objectives/${obj.id}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as {
        success: boolean;
        error?: { code?: string; message?: string };
      };

      if (res.status === 409) {
        const confirmForce = window.confirm(
          `${json.error?.message ?? "TP masih dipakai."} Tetap hapus secara paksa?`
        );
        if (!confirmForce) return;

        const forceRes = await fetch(`/api/objectives/${obj.id}?force=true`, {
          method: "DELETE",
        });
        const forceJson = (await forceRes.json()) as {
          success: boolean;
          error?: { message?: string };
        };
        if (!forceRes.ok || !forceJson.success) {
          setErrorMessage(forceJson.error?.message || "Gagal menghapus TP.");
          return;
        }
      } else if (!res.ok || !json.success) {
        setErrorMessage(json.error?.message || "Gagal menghapus TP.");
        return;
      }

      setObjectives((prev) => prev.filter((item) => item.id !== obj.id));
      setPathways((prev) =>
        prev.map((pathway) => ({
          ...pathway,
          items: pathway.items.filter(
            (item) => item.learning_objective_id !== obj.id
          ),
        }))
      );
      setStatusMessage(`TP ${obj.code} berhasil dihapus.`);
    } catch {
      setErrorMessage("Gagal terhubung ke server saat menghapus TP.");
    }
  }

  async function handleMoveObjective(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= objectives.length) return;

    const nextList = [...objectives];
    const [moved] = nextList.splice(index, 1);
    nextList.splice(target, 0, moved);

    setReorderingTp(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const res = await fetch(`/api/projects/${project.id}/objectives/order`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          objective_ids: nextList.map((item) => item.id),
        }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: LearningObjectiveRecord[];
        error?: { message?: string };
      };

      if (!res.ok || !json.success || !json.data) {
        setErrorMessage(json.error?.message || "Gagal menyimpan urutan TP.");
        return;
      }
      setObjectives(json.data);
      setStatusMessage("Urutan TP berhasil diperbarui.");
    } catch {
      setErrorMessage("Gagal terhubung ke server saat mengurutkan TP.");
    } finally {
      setReorderingTp(false);
    }
  }

  async function handleCreatePathway(event: React.FormEvent) {
    event.preventDefault();
    setCreatingPathway(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const res = await fetch(`/api/projects/${project.id}/pathways`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: pathwayName,
          description: pathwayDescription || undefined,
        }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: LearningPathwayRecord;
        error?: { message?: string };
      };

      if (!res.ok || !json.success || !json.data) {
        setErrorMessage(json.error?.message || "Gagal membuat ATP baru.");
        return;
      }

      const created = json.data;
      setPathways((prev) => [created, ...prev]);
      setSelectedPathwayId(created.id);
      setPathwayName("");
      setPathwayDescription("");
      setStatusMessage(`ATP "${created.name}" berhasil dibuat.`);
    } catch {
      setErrorMessage("Gagal terhubung ke server saat membuat ATP.");
    } finally {
      setCreatingPathway(false);
    }
  }

  async function persistPathwayOrder(
    pathwayId: string,
    orderedObjectiveIds: string[]
  ) {
    setSavingPathwayItems(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const res = await fetch(`/api/pathways/${pathwayId}/items`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ objective_ids: orderedObjectiveIds }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: LearningPathwayItemRecord[];
        error?: { message?: string };
      };

      if (!res.ok || !json.success || !json.data) {
        setErrorMessage(
          json.error?.message || "Gagal menyimpan susunan TP dalam ATP."
        );
        return;
      }

      const updatedItems = json.data;
      setPathways((prev) =>
        prev.map((p) =>
          p.id === pathwayId ? { ...p, items: updatedItems } : p
        )
      );
      setStatusMessage("Alur Tujuan Pembelajaran (ATP) berhasil disimpan.");
    } catch {
      setErrorMessage("Gagal terhubung ke server saat menyimpan ATP.");
    } finally {
      setSavingPathwayItems(false);
    }
  }

  function handleToggleObjectiveInPathway(objectiveId: string) {
    if (!selectedPathway) return;
    const currentIds = selectedPathway.items.map(
      (item) => item.learning_objective_id
    );
    const exists = currentIds.includes(objectiveId);
    const nextIds = exists
      ? currentIds.filter((id) => id !== objectiveId)
      : [...currentIds, objectiveId];
    void persistPathwayOrder(selectedPathway.id, nextIds);
  }

  function handleMovePathwayItem(index: number, direction: -1 | 1) {
    if (!selectedPathway) return;
    const currentIds = selectedPathway.items.map(
      (item) => item.learning_objective_id
    );
    const target = index + direction;
    if (target < 0 || target >= currentIds.length) return;
    const nextIds = [...currentIds];
    const [moved] = nextIds.splice(index, 1);
    nextIds.splice(target, 0, moved);
    void persistPathwayOrder(selectedPathway.id, nextIds);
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
          Kurikulum, TP &amp; ATP — {project.name}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {project.education_level} · Fase {project.phase} · Kelas{" "}
          {project.grade} · {project.subject} · Materi: {project.topic}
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

      {statusMessage ? (
        <div
          role="status"
          className="rounded-lg border border-primary/30 bg-primary/10 px-4 py-3 text-sm text-foreground"
        >
          {statusMessage}
        </div>
      ) : null}

      {/* Bagian 1: Tujuan Pembelajaran (TP) */}
      <Card>
        <CardHeader>
          <CardTitle>Tujuan Pembelajaran (TP)</CardTitle>
          <CardDescription>
            Setiap TP wajib tertaut ke satu Capaian Pembelajaran (CP). Urutan TP
            di bawah menjadi acuan pembelajaran dan modul ajar.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {availableOutcomes.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-5 text-center text-sm">
              <p className="font-medium text-foreground">
                Belum ada Capaian Pembelajaran (CP) yang tersedia untuk proyek
                ini.
              </p>
              <p className="mt-1 text-muted-foreground">
                Tambahkan versi kurikulum dan CP terlebih dahulu di Curriculum
                Hub agar dapat ditautkan ke TP.
              </p>
              <Button asChild variant="outline" className="mt-3">
                <Link href="/curriculum">Buka Curriculum Hub</Link>
              </Button>
            </div>
          ) : (
            <form
              onSubmit={handleSaveObjective}
              className="space-y-3 rounded-lg border border-border bg-muted/30 p-4"
            >
              <h2 className="text-sm font-semibold text-foreground">
                {editingObjectiveId
                  ? "Edit Tujuan Pembelajaran (TP)"
                  : "Tambah Tujuan Pembelajaran (TP)"}
              </h2>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label htmlFor="tp_code">Kode TP</Label>
                  <Input
                    id="tp_code"
                    required
                    value={tpCode}
                    onChange={(e) => setTpCode(e.target.value)}
                    placeholder="Contoh: TP-E.1"
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label htmlFor="tp_outcome">
                    Capaian Pembelajaran (CP) Acuan
                  </Label>
                  <select
                    id="tp_outcome"
                    required
                    className={SELECT_CLASS_NAME}
                    value={tpOutcomeId}
                    onChange={(e) => setTpOutcomeId(e.target.value)}
                  >
                    {availableOutcomes.map((outcome) => (
                      <option key={outcome.id} value={outcome.id}>
                        Fase {outcome.phase}
                        {outcome.element ? ` — ${outcome.element}` : ""}:{" "}
                        {outcome.description.slice(0, 80)}...
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="tp_description">
                  Rumusan Tujuan Pembelajaran
                </Label>
                <Textarea
                  id="tp_description"
                  required
                  value={tpDescription}
                  onChange={(e) => setTpDescription(e.target.value)}
                  placeholder="Contoh: Peserta didik mampu menjelaskan konsep variabel dan mengidentifikasi penggunaan variabel dalam program sederhana."
                />
              </div>
              <div className="flex justify-end gap-2">
                {editingObjectiveId ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={resetTpForm}
                  >
                    Batal Edit
                  </Button>
                ) : null}
                <Button type="submit" disabled={savingObjective}>
                  {savingObjective ? (
                    <>
                      <Loader2 className="animate-spin" />
                      Menyimpan...
                    </>
                  ) : editingObjectiveId ? (
                    "Perbarui TP"
                  ) : (
                    <>
                      <Plus />
                      Tambah TP
                    </>
                  )}
                </Button>
              </div>
            </form>
          )}

          {objectives.length === 0 ? (
            <p className="rounded-md border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
              Belum ada TP di proyek ini.
            </p>
          ) : (
            <div className="space-y-3">
              {objectives.map((obj, index) => {
                const linkedCp = outcomeMap.get(obj.learning_outcome_id);
                return (
                  <div
                    key={obj.id}
                    className="rounded-lg border border-border bg-card p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline">#{obj.sequence_number}</Badge>
                        <Badge variant="default">{obj.code}</Badge>
                        <Badge
                          variant={
                            obj.approval_status === "approved"
                              ? "secondary"
                              : "muted"
                          }
                        >
                          {obj.approval_status === "approved"
                            ? "Disetujui"
                            : "Draft"}
                        </Badge>
                      </div>

                      <div className="flex flex-wrap items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={reorderingTp || index === 0}
                          onClick={() => handleMoveObjective(index, -1)}
                          aria-label={`Naikkan urutan ${obj.code}`}
                        >
                          <ArrowUp className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={
                            reorderingTp || index === objectives.length - 1
                          }
                          onClick={() => handleMoveObjective(index, 1)}
                          aria-label={`Turunkan urutan ${obj.code}`}
                        >
                          <ArrowDown className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleToggleApproval(obj)}
                        >
                          <CheckCircle2 className="size-3.5" />
                          {obj.approval_status === "approved"
                            ? "Jadikan Draft"
                            : "Setujui"}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => startEditTp(obj)}
                        >
                          <Pencil className="size-3.5" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => handleDeleteObjective(obj)}
                        >
                          <Trash2 className="size-3.5" />
                          Hapus
                        </Button>
                      </div>
                    </div>

                    <p className="mt-2.5 text-sm text-foreground">
                      {obj.description}
                    </p>
                    {linkedCp ? (
                      <p className="mt-2 text-xs text-muted-foreground">
                        CP Terkait: Fase {linkedCp.phase}
                        {linkedCp.element ? ` · ${linkedCp.element}` : ""}
                        {linkedCp.source_reference
                          ? ` (${linkedCp.source_reference})`
                          : ""}
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Bagian 2: Alur Tujuan Pembelajaran (ATP — P3-T8) */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ListOrdered className="size-5 text-primary" />
            Alur Tujuan Pembelajaran (ATP)
          </CardTitle>
          <CardDescription>
            Susun dan urutkan rangkaian TP menjadi alur pembelajaran untuk
            proyek ini.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <form
            onSubmit={handleCreatePathway}
            className="grid gap-3 rounded-lg border border-border bg-muted/30 p-4 sm:grid-cols-2"
          >
            <div className="space-y-1">
              <Label htmlFor="atp_name">Nama ATP Baru</Label>
              <Input
                id="atp_name"
                required
                value={pathwayName}
                onChange={(e) => setPathwayName(e.target.value)}
                placeholder="Contoh: ATP Semester Ganjil — Variabel & Algoritma"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="atp_desc">Deskripsi Singkat (Opsional)</Label>
              <Input
                id="atp_desc"
                value={pathwayDescription}
                onChange={(e) => setPathwayDescription(e.target.value)}
                placeholder="Alur pertemuan 1 sampai 4"
              />
            </div>
            <div className="flex justify-end sm:col-span-2">
              <Button type="submit" disabled={creatingPathway}>
                {creatingPathway ? (
                  <>
                    <Loader2 className="animate-spin" />
                    Membuat...
                  </>
                ) : (
                  <>
                    <Plus />
                    Buat ATP
                  </>
                )}
              </Button>
            </div>
          </form>

          {pathways.length === 0 ? (
            <p className="rounded-md border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
              Belum ada ATP di proyek ini.
            </p>
          ) : (
            <div className="grid gap-4 lg:grid-cols-12">
              <div className="space-y-2 lg:col-span-4">
                {pathways.map((pathway) => {
                  const isActive = pathway.id === selectedPathwayId;
                  return (
                    <button
                      key={pathway.id}
                      type="button"
                      onClick={() => setSelectedPathwayId(pathway.id)}
                      className={`w-full rounded-lg border p-3 text-left transition-colors ${
                        isActive
                          ? "border-primary bg-primary/5"
                          : "border-border bg-card hover:border-primary/40"
                      }`}
                    >
                      <p className="text-sm font-semibold text-foreground">
                        {pathway.name}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {pathway.items.length} TP tersusun
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-4 lg:col-span-8">
                {selectedPathway ? (
                  <>
                    <div className="space-y-2">
                      <h3 className="text-sm font-semibold text-foreground">
                        Urutan TP dalam &ldquo;{selectedPathway.name}&rdquo;
                      </h3>
                      {selectedPathway.items.length === 0 ? (
                        <p className="rounded-md border border-dashed border-border p-3 text-xs text-muted-foreground">
                          Belum ada TP dimasukkan ke ATP ini. Pilih TP di bawah
                          untuk menambahkan.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {selectedPathway.items.map((item, idx) => {
                            const obj = objectiveMap.get(
                              item.learning_objective_id
                            );
                            return (
                              <div
                                key={item.id}
                                className="flex items-center justify-between gap-2 rounded-md border border-border bg-card px-3 py-2 text-sm"
                              >
                                <div className="min-w-0">
                                  <span className="mr-2 font-semibold text-primary">
                                    {item.sequence_number}.
                                  </span>
                                  <span className="font-medium">
                                    {obj?.code ?? "TP"}
                                  </span>
                                  <span className="ml-2 text-muted-foreground">
                                    {obj?.description}
                                  </span>
                                </div>
                                <div className="flex shrink-0 items-center gap-1">
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    disabled={savingPathwayItems || idx === 0}
                                    onClick={() =>
                                      handleMovePathwayItem(idx, -1)
                                    }
                                    aria-label="Naikkan urutan TP di ATP"
                                  >
                                    <ArrowUp className="size-4" />
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    disabled={
                                      savingPathwayItems ||
                                      idx === selectedPathway.items.length - 1
                                    }
                                    onClick={() =>
                                      handleMovePathwayItem(idx, 1)
                                    }
                                    aria-label="Turunkan urutan TP di ATP"
                                  >
                                    <ArrowDown className="size-4" />
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="text-destructive"
                                    disabled={savingPathwayItems}
                                    onClick={() =>
                                      handleToggleObjectiveInPathway(
                                        item.learning_objective_id
                                      )
                                    }
                                  >
                                    Keluarkan
                                  </Button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {objectives.length > 0 ? (
                      <div className="space-y-2">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Tambahkan TP Proyek ke ATP
                        </h4>
                        <div className="flex flex-wrap gap-2">
                          {objectives.map((obj) => {
                            const included = selectedPathway.items.some(
                              (i) => i.learning_objective_id === obj.id
                            );
                            return (
                              <Button
                                key={obj.id}
                                type="button"
                                size="sm"
                                variant={included ? "secondary" : "outline"}
                                disabled={savingPathwayItems}
                                onClick={() =>
                                  handleToggleObjectiveInPathway(obj.id)
                                }
                              >
                                {included ? "✓ " : "+ "}
                                {obj.code}
                              </Button>
                            );
                          })}
                        </div>
                      </div>
                    ) : null}
                  </>
                ) : null}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
