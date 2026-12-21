"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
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
import {
  ASSESSMENT_TYPES,
  ASSESSMENT_TYPE_LABELS,
  MVP_PRIMARY_QUESTION_TYPES,
  QUESTION_TYPE_LABELS,
  type AchievementCriterion,
  type AssessmentType,
  type QuestionType,
  type RubricCriterion,
} from "@/schemas/assessment";
import type {
  AssessmentFull,
  AssessmentItemWithObjectives,
  AssessmentListResult,
  RubricRecord,
} from "@/services/assessments/assessment.service";
import type { GeneratedAssessmentItemsOutput } from "@/services/ai/schemas/generation.schemas";
import type { LearningObjectiveRecord } from "@/services/curriculum/curriculum.service";
import type { ModuleRecord } from "@/services/modules/module.service";
import type { ProjectRecord } from "@/services/projects/project.service";

interface AssessmentLabClientProps {
  project: ProjectRecord;
  moduleData: ModuleRecord;
  objectives: LearningObjectiveRecord[];
  initialData: AssessmentListResult;
}

const SELECT_CLASS_NAME =
  "flex h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const DEFAULT_RUBRIC_CRITERION: RubricCriterion = {
  name: "Ketepatan Konsep",
  levels: [
    { label: "Sangat Baik", descriptor: "Penjelasan akurat dan lengkap.", score: 4 },
    { label: "Baik", descriptor: "Penjelasan cukup akurat dengan sedikit kekurangan.", score: 3 },
    { label: "Cukup", descriptor: "Memahami konsep dasar namun belum lengkap.", score: 2 },
    { label: "Perlu Bimbingan", descriptor: "Belum menunjukkan pemahaman konsep.", score: 1 },
  ],
};

function recalcScore(items: AssessmentItemWithObjectives[]): number {
  return items.reduce((sum, item) => sum + (Number(item.score) || 0), 0);
}

interface PendingAIGeneratedQuestions {
  generation_id: string;
  content: GeneratedAssessmentItemsOutput;
  rationale: string;
  assumptions: string[];
  model: string;
  prompt_version: string;
}

export function AssessmentLabClient({
  project,
  moduleData,
  objectives,
  initialData,
}: AssessmentLabClientProps) {
  const [assessments, setAssessments] = useState<AssessmentFull[]>(
    initialData.assessments
  );
  const [selectedAssessmentId, setSelectedAssessmentId] = useState<string | null>(
    initialData.assessments[0]?.id ?? null
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Form Buat Asesmen
  const [newAssessmentTitle, setNewAssessmentTitle] = useState("");
  const [newAssessmentType, setNewAssessmentType] =
    useState<AssessmentType>("formative");
  const [newAssessmentDesc, setNewAssessmentDesc] = useState("");
  const [creatingAssessment, setCreatingAssessment] = useState(false);

  // Form Buat/Edit Butir Soal
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [questionType, setQuestionType] = useState<"multiple_choice" | "essay">(
    "multiple_choice"
  );
  const [questionText, setQuestionText] = useState("");
  const [optionsText, setOptionsText] = useState(
    "A. \nB. \nC. \nD. "
  );
  const [answerKey, setAnswerKey] = useState("");
  const [explanation, setExplanation] = useState("");
  const [score, setScore] = useState("10");
  const [savingItem, setSavingItem] = useState(false);
  const [mappingBusyKey, setMappingBusyKey] = useState<string | null>(null);

  // Rubrik state
  const selectedAssessment =
    assessments.find((a) => a.id === selectedAssessmentId) ?? null;

  const [rubricTitle, setRubricTitle] = useState(
    selectedAssessment?.rubric?.title ?? "Rubrik Penilaian"
  );
  const [rubricCriteria, setRubricCriteria] = useState<RubricCriterion[]>(
    selectedAssessment?.rubric?.criteria ?? [DEFAULT_RUBRIC_CRITERION]
  );
  const [achievementText, setAchievementText] = useState(
    selectedAssessment?.rubric?.achievement_criteria
      ?.map((ac) => `${ac.label}|${ac.min_score}|${ac.description}`)
      .join("\n") ?? "Tuntas|75|Memahami konsep utama dan contoh penerapannya."
  );
  const [savingRubric, setSavingRubric] = useState(false);

  // Generate Soal AI state (P7-T6)
  const [aiInstruction, setAiInstruction] = useState("");
  const [generatingAI, setGeneratingAI] = useState(false);
  const [actingAI, setActingAI] = useState(false);
  const [pendingAI, setPendingAI] =
    useState<PendingAIGeneratedQuestions | null>(null);

  const objectiveMap = new Map(objectives.map((o) => [o.id, o]));
  const mappedObjectiveSet = new Set<string>();
  for (const a of assessments) {
    for (const item of a.items) {
      for (const objId of item.objective_ids) {
        mappedObjectiveSet.add(objId);
      }
    }
  }
  const unmappedObjectives = objectives.filter(
    (o) => !mappedObjectiveSet.has(o.id)
  );

  function syncRubricEditor(assessment: AssessmentFull | null) {
    setRubricTitle(assessment?.rubric?.title ?? "Rubrik Penilaian");
    setRubricCriteria(
      assessment?.rubric?.criteria && assessment.rubric.criteria.length > 0
        ? assessment.rubric.criteria
        : [DEFAULT_RUBRIC_CRITERION]
    );
    setAchievementText(
      assessment?.rubric?.achievement_criteria
        ?.map((ac) => `${ac.label}|${ac.min_score}|${ac.description}`)
        .join("\n") ?? "Tuntas|75|Memahami konsep utama dan contoh penerapannya."
    );
  }

  function handleSelectAssessment(assessment: AssessmentFull) {
    setSelectedAssessmentId(assessment.id);
    resetItemForm();
    setPendingAI(null);
    syncRubricEditor(assessment);
    setErrorMessage(null);
    setStatusMessage(null);
  }

  async function refreshAssessments(preserveId?: string | null) {
    const res = await fetch(`/api/modules/${moduleData.id}/assessments`);
    const json = (await res.json()) as {
      success: boolean;
      data?: AssessmentListResult;
    };
    if (res.ok && json.success && json.data) {
      setAssessments(json.data.assessments);
      const nextId =
        preserveId ??
        selectedAssessmentId ??
        json.data.assessments[0]?.id ??
        null;
      setSelectedAssessmentId(nextId);
      const matched =
        json.data.assessments.find((a) => a.id === nextId) ?? null;
      syncRubricEditor(matched);
    }
  }

  function resetItemForm() {
    setEditingItemId(null);
    setQuestionType("multiple_choice");
    setQuestionText("");
    setOptionsText("A. \nB. \nC. \nD. ");
    setAnswerKey("");
    setExplanation("");
    setScore("10");
  }

  function startEditItem(item: AssessmentItemWithObjectives) {
    setEditingItemId(item.id);
    setQuestionType(
      item.question_type === "multiple_choice" ? "multiple_choice" : "essay"
    );
    setQuestionText(item.question);
    setOptionsText(
      item.options && item.options.length > 0
        ? item.options.join("\n")
        : "A. \nB. \nC. \nD. "
    );
    setAnswerKey(item.answer_key);
    setExplanation(item.explanation);
    setScore(String(item.score));
  }

  async function handleCreateAssessment(event: React.FormEvent) {
    event.preventDefault();
    setCreatingAssessment(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const res = await fetch(`/api/modules/${moduleData.id}/assessments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newAssessmentTitle,
          assessment_type: newAssessmentType,
          description: newAssessmentDesc || undefined,
        }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: AssessmentFull;
        error?: { message?: string };
      };
      if (!res.ok || !json.success || !json.data) {
        setErrorMessage(json.error?.message || "Gagal membuat asesmen baru.");
        return;
      }
      const created = json.data;
      setAssessments((prev) => [created, ...prev]);
      setSelectedAssessmentId(created.id);
      syncRubricEditor(created);
      setNewAssessmentTitle("");
      setNewAssessmentDesc("");
      setStatusMessage(`Asesmen "${created.title}" berhasil dibuat.`);
    } catch {
      setErrorMessage("Gagal terhubung ke server saat membuat asesmen.");
    } finally {
      setCreatingAssessment(false);
    }
  }

  async function handleDeleteAssessment(assessment: AssessmentFull) {
    if (
      !window.confirm(
        `Hapus asesmen "${assessment.title}" beserta seluruh butir soal dan rubriknya?`
      )
    ) {
      return;
    }

    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/assessments/${assessment.id}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as {
        success: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !json.success) {
        setErrorMessage(json.error?.message || "Gagal menghapus asesmen.");
        return;
      }
      const remaining = assessments.filter((a) => a.id !== assessment.id);
      setAssessments(remaining);
      const next = remaining[0] ?? null;
      setSelectedAssessmentId(next?.id ?? null);
      syncRubricEditor(next);
      setStatusMessage(`Asesmen "${assessment.title}" berhasil dihapus.`);
    } catch {
      setErrorMessage("Gagal terhubung ke server saat menghapus asesmen.");
    }
  }

  async function handleSaveItem(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedAssessment) return;
    setSavingItem(true);
    setErrorMessage(null);
    setStatusMessage(null);

    const parsedScore = Number(score);
    const parsedOptions =
      questionType === "multiple_choice"
        ? optionsText
            .split("\n")
            .map((line) => line.trim())
            .filter(Boolean)
        : null;

    try {
      const endpoint = editingItemId
        ? `/api/items/${editingItemId}`
        : `/api/assessments/${selectedAssessment.id}/items`;
      const method = editingItemId ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question_type: questionType,
          question: questionText,
          options: parsedOptions,
          answer_key: answerKey,
          explanation,
          score: Number.isFinite(parsedScore) ? parsedScore : 10,
        }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: AssessmentItemWithObjectives;
        error?: { message?: string };
      };
      if (!res.ok || !json.success || !json.data) {
        setErrorMessage(json.error?.message || "Gagal menyimpan butir soal.");
        return;
      }
      const saved = json.data;
      setAssessments((prev) =>
        prev.map((a) => {
          if (a.id !== selectedAssessment.id) return a;
          const nextItems = editingItemId
            ? a.items.map((item) => (item.id === saved.id ? saved : item))
            : [...a.items, saved];
          return { ...a, items: nextItems, total_score: recalcScore(nextItems) };
        })
      );
      resetItemForm();
      setStatusMessage(
        editingItemId
          ? "Butir soal berhasil diperbarui."
          : "Butir soal berhasil ditambahkan."
      );
    } catch {
      setErrorMessage("Gagal terhubung ke server saat menyimpan butir soal.");
    } finally {
      setSavingItem(false);
    }
  }

  async function handleToggleItemApproval(item: AssessmentItemWithObjectives) {
    if (!selectedAssessment) return;
    const nextStatus =
      item.approval_status === "approved" ? "draft" : "approved";
    try {
      const res = await fetch(`/api/items/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approval_status: nextStatus }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: AssessmentItemWithObjectives;
        error?: { message?: string };
      };
      if (!res.ok || !json.success || !json.data) {
        setErrorMessage(json.error?.message || "Gagal mengubah status soal.");
        return;
      }
      const saved = json.data;
      setAssessments((prev) =>
        prev.map((a) =>
          a.id === selectedAssessment.id
            ? {
                ...a,
                items: a.items.map((i) => (i.id === saved.id ? saved : i)),
              }
            : a
        )
      );
    } catch {
      setErrorMessage("Gagal menghubungi server.");
    }
  }

  async function handleDeleteItem(item: AssessmentItemWithObjectives) {
    if (!selectedAssessment) return;
    try {
      const res = await fetch(`/api/items/${item.id}`, { method: "DELETE" });
      const json = (await res.json()) as {
        success: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !json.success) {
        setErrorMessage(json.error?.message || "Gagal menghapus butir soal.");
        return;
      }
      setAssessments((prev) =>
        prev.map((a) => {
          if (a.id !== selectedAssessment.id) return a;
          const nextItems = a.items.filter((i) => i.id !== item.id);
          return { ...a, items: nextItems, total_score: recalcScore(nextItems) };
        })
      );
      setStatusMessage("Butir soal berhasil dihapus.");
    } catch {
      setErrorMessage("Gagal terhubung ke server saat menghapus soal.");
    }
  }

  async function handleToggleObjective(
    item: AssessmentItemWithObjectives,
    objectiveId: string
  ) {
    if (!selectedAssessment) return;
    const exists = item.objective_ids.includes(objectiveId);
    const nextIds = exists
      ? item.objective_ids.filter((id) => id !== objectiveId)
      : [...item.objective_ids, objectiveId];
    setMappingBusyKey(`${item.id}:${objectiveId}`);
    setErrorMessage(null);

    try {
      const res = await fetch(`/api/items/${item.id}/objectives`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ objective_ids: nextIds }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: { assessment_item_id: string; objective_ids: string[] };
        error?: { message?: string };
      };
      if (!res.ok || !json.success || !json.data) {
        setErrorMessage(json.error?.message || "Gagal memetakan soal ke TP.");
        return;
      }
      const updatedIds = json.data.objective_ids;
      setAssessments((prev) =>
        prev.map((a) =>
          a.id === selectedAssessment.id
            ? {
                ...a,
                items: a.items.map((i) =>
                  i.id === item.id ? { ...i, objective_ids: updatedIds } : i
                ),
              }
            : a
        )
      );
      setStatusMessage("Pemetaan soal ↔ TP diperbarui.");
    } catch {
      setErrorMessage("Gagal terhubung ke server saat memetakan TP.");
    } finally {
      setMappingBusyKey(null);
    }
  }

  async function handleSaveRubric(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedAssessment) return;
    setSavingRubric(true);
    setErrorMessage(null);
    setStatusMessage(null);

    const parsedAchievements: AchievementCriterion[] = achievementText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [label, minScoreStr, description] = line.split("|");
        return {
          label: (label ?? "Tuntas").trim(),
          min_score: Number(minScoreStr) || 0,
          description: (description ?? "").trim(),
        };
      });

    try {
      const res = await fetch(
        `/api/assessments/${selectedAssessment.id}/rubric`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: rubricTitle,
            criteria: rubricCriteria,
            achievement_criteria: parsedAchievements,
          }),
        }
      );
      const json = (await res.json()) as {
        success: boolean;
        data?: RubricRecord;
        error?: { message?: string };
      };
      if (!res.ok || !json.success || !json.data) {
        setErrorMessage(json.error?.message || "Gagal menyimpan rubrik.");
        return;
      }
      const savedRubric = json.data;
      setAssessments((prev) =>
        prev.map((a) =>
          a.id === selectedAssessment.id ? { ...a, rubric: savedRubric } : a
        )
      );
      setStatusMessage("Rubrik penilaian berhasil disimpan.");
    } catch {
      setErrorMessage("Gagal terhubung ke server saat menyimpan rubrik.");
    } finally {
      setSavingRubric(false);
    }
  }

  async function handleGenerateQuestionsAI() {
    if (!selectedAssessment) return;
    setGeneratingAI(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const res = await fetch("/api/ai/generate-module", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_id: project.id,
          module_id: moduleData.id,
          generation_type: "assessment_items",
          context:
            aiInstruction.trim() ||
            `Buat 3 butir soal (campuran pilihan ganda dan uraian) untuk asesmen ${ASSESSMENT_TYPE_LABELS[selectedAssessment.assessment_type]} "${selectedAssessment.title}".`,
        }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: PendingAIGeneratedQuestions;
        error?: { message?: string };
      };
      if (!res.ok || !json.success || !json.data) {
        setErrorMessage(
          json.error?.message ||
            "Gagal menghasilkan draft soal dengan AI. Pastikan AI_API_KEY aktif atau buat soal secara manual."
        );
        return;
      }
      setPendingAI(json.data);
    } catch {
      setErrorMessage("Gagal terhubung ke server AI.");
    } finally {
      setGeneratingAI(false);
    }
  }

  async function handleApproveAIQuestions() {
    if (!pendingAI || !selectedAssessment) return;
    setActingAI(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const res = await fetch(
        `/api/ai/generations/${pendingAI.generation_id}/approve`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ target_assessment_id: selectedAssessment.id }),
        }
      );
      const json = (await res.json()) as {
        success: boolean;
        data?: { applied_item_ids?: string[] };
        error?: { message?: string };
      };
      if (!res.ok || !json.success) {
        setErrorMessage(
          json.error?.message || "Gagal menerapkan soal hasil AI."
        );
        return;
      }
      setPendingAI(null);
      await refreshAssessments(selectedAssessment.id);
      setStatusMessage(
        `${json.data?.applied_item_ids?.length ?? 0} butir soal draft dari AI berhasil ditambahkan ke asesmen ini.`
      );
    } catch {
      setErrorMessage("Gagal menghubungi server saat menyetujui soal AI.");
    } finally {
      setActingAI(false);
    }
  }

  async function handleRejectAIQuestions() {
    if (!pendingAI) return;
    setActingAI(true);
    try {
      await fetch(`/api/ai/generations/${pendingAI.generation_id}/reject`, {
        method: "POST",
      });
      setPendingAI(null);
      setStatusMessage("Draft soal AI ditolak.");
    } finally {
      setActingAI(false);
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
            <ClipboardCheck className="size-6 text-primary" aria-hidden="true" />
            Assessment Lab — {moduleData.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Proyek: {project.name} · Susun instrumen diagnostik, formatif, atau
            sumatif, rubrik, serta pemetaan soal ↔ TP.
          </p>
        </div>

        <Button asChild variant="outline" size="sm">
          <Link href={`/modules/${moduleData.id}`}>
            <FileText className="size-4" />
            Editor Modul
          </Link>
        </Button>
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

      {/* Cakupan TP (Persiapan RULE-004) */}
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm">
          <div className="flex items-center gap-2">
            {unmappedObjectives.length === 0 && objectives.length > 0 ? (
              <CheckCircle2 className="size-4 text-secondary" />
            ) : (
              <AlertTriangle className="size-4 text-amber-600" />
            )}
            <span>
              {objectives.length === 0
                ? "Belum ada TP di proyek ini."
                : unmappedObjectives.length === 0
                  ? `Seluruh ${objectives.length} TP proyek sudah diukur oleh butir soal.`
                  : `${unmappedObjectives.length} dari ${objectives.length} TP belum memiliki soal asesmen:`}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {unmappedObjectives.map((tp) => (
              <Badge key={tp.id} variant="outline">
                {tp.code}
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Daftar & Form Buat Asesmen */}
        <aside className="space-y-4 lg:col-span-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Buat Asesmen Baru</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreateAssessment} className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="asmt_title">Judul Asesmen</Label>
                  <Input
                    id="asmt_title"
                    required
                    value={newAssessmentTitle}
                    onChange={(e) => setNewAssessmentTitle(e.target.value)}
                    placeholder="Contoh: Kuis Formatif Variabel"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="asmt_type">Jenis Asesmen</Label>
                  <select
                    id="asmt_type"
                    className={SELECT_CLASS_NAME}
                    value={newAssessmentType}
                    onChange={(e) =>
                      setNewAssessmentType(e.target.value as AssessmentType)
                    }
                  >
                    {ASSESSMENT_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {ASSESSMENT_TYPE_LABELS[type]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="asmt_desc">Deskripsi (Opsional)</Label>
                  <Textarea
                    id="asmt_desc"
                    value={newAssessmentDesc}
                    onChange={(e) => setNewAssessmentDesc(e.target.value)}
                    placeholder="Petunjuk singkat atau waktu pengerjaan..."
                    className="min-h-18"
                  />
                </div>
                <Button
                  type="submit"
                  className="w-full"
                  disabled={creatingAssessment}
                >
                  {creatingAssessment ? (
                    <Loader2 className="animate-spin" />
                  ) : (
                    <Plus />
                  )}
                  Buat Asesmen
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="space-y-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Daftar Asesmen ({assessments.length})
            </h2>
            {assessments.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center text-xs text-muted-foreground">
                  Belum ada instrumen asesmen pada modul ini.
                </CardContent>
              </Card>
            ) : (
              assessments.map((a) => {
                const isSelected = a.id === selectedAssessmentId;
                return (
                  <div
                    key={a.id}
                    className={`rounded-xl border p-4 transition-colors ${
                      isSelected
                        ? "border-primary bg-primary/5 shadow-xs"
                        : "border-border bg-card hover:border-primary/40"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectAssessment(a)}
                      className="w-full text-left"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold text-foreground">
                          {a.title}
                        </p>
                        <Badge variant="default">
                          {ASSESSMENT_TYPE_LABELS[a.assessment_type]}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {a.items.length} butir soal · Total skor: {a.total_score}
                      </p>
                    </button>
                    <div className="mt-2 flex justify-end">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs text-destructive hover:text-destructive"
                        onClick={() => handleDeleteAssessment(a)}
                      >
                        <Trash2 className="size-3.5" />
                        Hapus
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* Workspace Butir Soal, AI Generator & Rubrik */}
        <section className="space-y-6 lg:col-span-8">
          {!selectedAssessment ? (
            <Card>
              <CardContent className="py-14 text-center text-sm text-muted-foreground">
                Buat atau pilih salah satu asesmen di panel kiri untuk mengelola
                butir soal, kunci jawaban, rubrik, dan generate soal AI.
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Panel Generate Soal AI (P7-T6) */}
              <Card className="border-accent/30 bg-accent/5">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Sparkles className="size-4 text-accent" />
                    Generate Soal dengan AI
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Memakai pipeline Phase 5 (Google Gemini). Hasil soal selalu
                    berstatus <strong>draft</strong> dan terpetakan otomatis ke
                    kode TP proyek setelah Anda setujui.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Input
                      value={aiInstruction}
                      onChange={(e) => setAiInstruction(e.target.value)}
                      placeholder="Mis. buat 2 soal pilihan ganda dan 1 soal uraian tingkat C3-C4..."
                      className="bg-card"
                    />
                    <Button
                      type="button"
                      variant="accent"
                      disabled={generatingAI || actingAI}
                      onClick={handleGenerateQuestionsAI}
                    >
                      {generatingAI ? (
                        <>
                          <Loader2 className="animate-spin" />
                          Menyusun...
                        </>
                      ) : (
                        <>
                          <Sparkles />
                          Generate Draft Soal
                        </>
                      )}
                    </Button>
                  </div>

                  {pendingAI ? (
                    <div className="space-y-3 rounded-lg border border-primary/30 bg-card p-4 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge variant="default">
                          Pratinjau {pendingAI.content.items.length} Draft Soal
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {pendingAI.model} · {pendingAI.prompt_version}
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        {pendingAI.content.items.map((item, idx) => (
                          <div
                            key={idx}
                            className="rounded-md border border-border bg-muted/30 p-3 text-xs"
                          >
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge variant="outline">
                                {QUESTION_TYPE_LABELS[item.question_type]}
                              </Badge>
                              <Badge variant="muted">Skor {item.score}</Badge>
                              {item.tp_codes.map((code) => (
                                <Badge key={code} variant="secondary">
                                  {code}
                                </Badge>
                              ))}
                            </div>
                            <p className="mt-1.5 font-medium text-foreground">
                              {item.question}
                            </p>
                            <p className="mt-1 text-muted-foreground">
                              Kunci: {item.answer_key}
                            </p>
                          </div>
                        ))}
                      </div>

                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="text-destructive"
                          disabled={actingAI}
                          onClick={handleRejectAIQuestions}
                        >
                          <X className="size-4" />
                          Tolak
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          disabled={actingAI}
                          onClick={handleApproveAIQuestions}
                        >
                          <Check className="size-4" />
                          Setujui &amp; Tambahkan ke Asesmen
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </CardContent>
              </Card>

              {/* Form Tambah / Edit Butir Soal (P7-T2 & P7-T3) */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    {editingItemId
                      ? "Edit Butir Soal"
                      : `Tambah Butir Soal — ${selectedAssessment.title}`}
                  </CardTitle>
                  <CardDescription>
                    Total skor saat ini:{" "}
                    <strong className="text-foreground">
                      {selectedAssessment.total_score}
                    </strong>{" "}
                    ({selectedAssessment.items.length} soal)
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSaveItem} className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="space-y-1 sm:col-span-2">
                        <Label htmlFor="q_type">Jenis Instrumen</Label>
                        <select
                          id="q_type"
                          className={SELECT_CLASS_NAME}
                          value={questionType}
                          onChange={(e) =>
                            setQuestionType(
                              e.target.value as "multiple_choice" | "essay"
                            )
                          }
                        >
                          {MVP_PRIMARY_QUESTION_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {QUESTION_TYPE_LABELS[t]}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="q_score">Skor</Label>
                        <Input
                          id="q_score"
                          type="number"
                          min={0}
                          max={1000}
                          value={score}
                          onChange={(e) => setScore(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="q_text">Pertanyaan</Label>
                      <Textarea
                        id="q_text"
                        required
                        value={questionText}
                        onChange={(e) => setQuestionText(e.target.value)}
                        placeholder="Tuliskan pertanyaan yang jelas dan terukur..."
                      />
                    </div>

                    {questionType === "multiple_choice" ? (
                      <div className="space-y-1">
                        <Label htmlFor="q_options">
                          Opsi Jawaban (satu baris per opsi)
                        </Label>
                        <Textarea
                          id="q_options"
                          value={optionsText}
                          onChange={(e) => setOptionsText(e.target.value)}
                          placeholder={"A. Opsi pertama\nB. Opsi kedua\nC. Opsi ketiga\nD. Opsi keempat"}
                        />
                      </div>
                    ) : null}

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label htmlFor="q_key">Kunci Jawaban</Label>
                        <Textarea
                          id="q_key"
                          value={answerKey}
                          onChange={(e) => setAnswerKey(e.target.value)}
                          placeholder="Jawaban benar atau poin jawaban..."
                          className="min-h-20"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="q_explanation">Pembahasan</Label>
                        <Textarea
                          id="q_explanation"
                          value={explanation}
                          onChange={(e) => setExplanation(e.target.value)}
                          placeholder="Penjelasan konsep Informatika yang benar..."
                          className="min-h-20"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end gap-2">
                      {editingItemId ? (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={resetItemForm}
                        >
                          Batal Edit
                        </Button>
                      ) : null}
                      <Button type="submit" disabled={savingItem}>
                        {savingItem ? (
                          <Loader2 className="animate-spin" />
                        ) : (
                          <Plus />
                        )}
                        {editingItemId ? "Perbarui Soal" : "Tambah Soal"}
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>

              {/* Daftar Butir Soal & Pemetaan TP (P7-T5) */}
              <div className="space-y-3">
                {selectedAssessment.items.map((item, idx) => (
                  <Card key={item.id}>
                    <CardHeader className="pb-2">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="outline">#{idx + 1}</Badge>
                          <Badge variant="default">
                            {QUESTION_TYPE_LABELS[
                              item.question_type as QuestionType
                            ] ?? item.question_type}
                          </Badge>
                          <Badge variant="muted">Skor: {item.score}</Badge>
                          <Badge
                            variant={
                              item.approval_status === "approved"
                                ? "secondary"
                                : "outline"
                            }
                          >
                            {item.approval_status === "approved"
                              ? "Disetujui"
                              : "Draft"}
                          </Badge>
                        </div>

                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => handleToggleItemApproval(item)}
                          >
                            <CheckCircle2 className="size-3.5" />
                            {item.approval_status === "approved"
                              ? "Jadikan Draft"
                              : "Setujui"}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => startEditItem(item)}
                          >
                            <Pencil className="size-3.5" />
                            Edit
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="text-destructive hover:text-destructive"
                            onClick={() => handleDeleteItem(item)}
                          >
                            <Trash2 className="size-3.5" />
                            Hapus
                          </Button>
                        </div>
                      </div>
                    </CardHeader>

                    <CardContent className="space-y-3 text-sm">
                      <p className="font-medium text-foreground">
                        {item.question}
                      </p>

                      {item.options && item.options.length > 0 ? (
                        <ul className="space-y-1 rounded-md bg-muted/30 p-3 text-xs text-foreground">
                          {item.options.map((opt, optIdx) => (
                            <li key={optIdx}>{opt}</li>
                          ))}
                        </ul>
                      ) : null}

                      <div className="grid gap-2 text-xs sm:grid-cols-2">
                        <div className="rounded-md border border-border p-2.5">
                          <p className="font-semibold text-muted-foreground">
                            Kunci Jawaban
                          </p>
                          <p className="mt-1 text-foreground">
                            {item.answer_key || "—"}
                          </p>
                        </div>
                        <div className="rounded-md border border-border p-2.5">
                          <p className="font-semibold text-muted-foreground">
                            Pembahasan
                          </p>
                          <p className="mt-1 text-foreground">
                            {item.explanation || "—"}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-1.5 border-t border-border pt-3">
                        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Pemetaan Soal ↔ TP
                        </p>
                        {objectives.length === 0 ? (
                          <p className="text-xs text-muted-foreground">
                            Belum ada TP di proyek ini.
                          </p>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {objectives.map((tp) => {
                              const mapped = item.objective_ids.includes(tp.id);
                              const busy =
                                mappingBusyKey === `${item.id}:${tp.id}`;
                              return (
                                <Button
                                  key={tp.id}
                                  type="button"
                                  size="sm"
                                  variant={mapped ? "secondary" : "outline"}
                                  disabled={busy}
                                  title={objectiveMap.get(tp.id)?.description}
                                  onClick={() =>
                                    handleToggleObjective(item, tp.id)
                                  }
                                >
                                  {mapped ? "✓ " : "+ "}
                                  {tp.code}
                                </Button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {/* Editor Rubrik Penilaian (P7-T4) */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    Rubrik &amp; Kriteria Ketercapaian
                  </CardTitle>
                  <CardDescription>
                    Tentukan kriteria penilaian, deskriptor per level, skor,
                    serta batas kriteria ketercapaian tujuan pembelajaran.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSaveRubric} className="space-y-4">
                    <div className="space-y-1">
                      <Label htmlFor="rubric_title">Judul Rubrik</Label>
                      <Input
                        id="rubric_title"
                        required
                        value={rubricTitle}
                        onChange={(e) => setRubricTitle(e.target.value)}
                      />
                    </div>

                    <div className="space-y-3">
                      {rubricCriteria.map((criterion, cIdx) => (
                        <div
                          key={cIdx}
                          className="space-y-2 rounded-lg border border-border bg-muted/20 p-3.5"
                        >
                          <div className="flex items-center gap-2">
                            <Input
                              value={criterion.name}
                              onChange={(e) => {
                                const next = rubricCriteria.map((c, idx) =>
                                  idx === cIdx
                                    ? { ...c, name: e.target.value }
                                    : c
                                );
                                setRubricCriteria(next);
                              }}
                              placeholder="Nama kriteria (mis. Ketepatan Konsep)"
                            />
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="text-destructive"
                              disabled={rubricCriteria.length <= 1}
                              onClick={() =>
                                setRubricCriteria((prev) =>
                                  prev.filter((_, idx) => idx !== cIdx)
                                )
                              }
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          </div>

                          <div className="grid gap-2 sm:grid-cols-2">
                            {criterion.levels.map((lvl, lIdx) => (
                              <div
                                key={lIdx}
                                className="space-y-1 rounded-md border border-border bg-card p-2.5 text-xs"
                              >
                                <div className="flex gap-2">
                                  <Input
                                    value={lvl.label}
                                    onChange={(e) => {
                                      const next = rubricCriteria.map(
                                        (c, idx) =>
                                          idx === cIdx
                                            ? {
                                                ...c,
                                                levels: c.levels.map((l, i) =>
                                                  i === lIdx
                                                    ? {
                                                        ...l,
                                                        label: e.target.value,
                                                      }
                                                    : l
                                                ),
                                              }
                                            : c
                                      );
                                      setRubricCriteria(next);
                                    }}
                                    className="h-8 text-xs font-medium"
                                  />
                                  <Input
                                    type="number"
                                    value={lvl.score}
                                    onChange={(e) => {
                                      const next = rubricCriteria.map(
                                        (c, idx) =>
                                          idx === cIdx
                                            ? {
                                                ...c,
                                                levels: c.levels.map((l, i) =>
                                                  i === lIdx
                                                    ? {
                                                        ...l,
                                                        score:
                                                          Number(
                                                            e.target.value
                                                          ) || 0,
                                                      }
                                                    : l
                                                ),
                                              }
                                            : c
                                      );
                                      setRubricCriteria(next);
                                    }}
                                    className="h-8 w-20 text-xs"
                                  />
                                </div>
                                <Input
                                  value={lvl.descriptor}
                                  onChange={(e) => {
                                    const next = rubricCriteria.map((c, idx) =>
                                      idx === cIdx
                                        ? {
                                            ...c,
                                            levels: c.levels.map((l, i) =>
                                              i === lIdx
                                                ? {
                                                    ...l,
                                                    descriptor: e.target.value,
                                                  }
                                                : l
                                            ),
                                          }
                                        : c
                                    );
                                    setRubricCriteria(next);
                                  }}
                                  placeholder="Deskriptor capaian..."
                                  className="h-8 text-xs"
                                />
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setRubricCriteria((prev) => [
                            ...prev,
                            {
                              ...DEFAULT_RUBRIC_CRITERION,
                              name: `Kriteria ${prev.length + 1}`,
                            },
                          ])
                        }
                      >
                        <Plus className="size-3.5" />
                        Tambah Kriteria
                      </Button>
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="ach_criteria">
                        Kriteria Ketercapaian (format: Label|SkorMin|Deskripsi)
                      </Label>
                      <Textarea
                        id="ach_criteria"
                        value={achievementText}
                        onChange={(e) => setAchievementText(e.target.value)}
                        className="font-mono text-xs"
                      />
                    </div>

                    <div className="flex justify-end">
                      <Button type="submit" disabled={savingRubric}>
                        {savingRubric ? (
                          <Loader2 className="animate-spin" />
                        ) : null}
                        Simpan Rubrik
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
