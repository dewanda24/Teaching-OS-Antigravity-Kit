"use client";

import { useState } from "react";
import {
  BookOpen,
  ExternalLink,
  FileText,
  Loader2,
  Lock,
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
import { PHASES } from "@/lib/constants/learning";
import {
  REFERENCE_TYPES,
  REFERENCE_TYPE_LABELS,
  type ReferenceType,
} from "@/schemas/curriculum";
import type {
  CurriculumReferenceRecord,
  CurriculumVersionRecord,
  LearningOutcomeRecord,
} from "@/services/curriculum/curriculum.service";

interface CurriculumHubClientProps {
  initialVersions: CurriculumVersionRecord[];
  initialOutcomes: LearningOutcomeRecord[];
  initialReferences: CurriculumReferenceRecord[];
}

const SELECT_CLASS_NAME =
  "flex h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function CurriculumHubClient({
  initialVersions,
  initialOutcomes,
  initialReferences,
}: CurriculumHubClientProps) {
  const [versions, setVersions] =
    useState<CurriculumVersionRecord[]>(initialVersions);
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(
    initialVersions[0]?.id ?? null
  );
  const [outcomes, setOutcomes] =
    useState<LearningOutcomeRecord[]>(initialOutcomes);
  const [references, setReferences] =
    useState<CurriculumReferenceRecord[]>(initialReferences);

  const [loadingDetails, setLoadingDetails] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Form buat versi kurikulum
  const [showVersionForm, setShowVersionForm] = useState(
    initialVersions.length === 0
  );
  const [versionName, setVersionName] = useState("");
  const [versionCode, setVersionCode] = useState("");
  const [effectiveYear, setEffectiveYear] = useState("2025");
  const [sourceName, setSourceName] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [savingVersion, setSavingVersion] = useState(false);

  // Form buat / edit CP
  const [editingOutcomeId, setEditingOutcomeId] = useState<string | null>(null);
  const [cpSubject, setCpSubject] = useState("Informatika");
  const [cpPhase, setCpPhase] = useState<"E" | "F">("E");
  const [cpElement, setCpElement] = useState("");
  const [cpDescription, setCpDescription] = useState("");
  const [cpSourceRef, setCpSourceRef] = useState("");
  const [savingOutcome, setSavingOutcome] = useState(false);

  // Form buat / edit Referensi
  const [editingRefId, setEditingRefId] = useState<string | null>(null);
  const [refTitle, setRefTitle] = useState("");
  const [refType, setRefType] = useState<ReferenceType>("curriculum_document");
  const [refSourceName, setRefSourceName] = useState("");
  const [refSourceUrl, setRefSourceUrl] = useState("");
  const [refPage, setRefPage] = useState("");
  const [refNote, setRefNote] = useState("");
  const [savingRef, setSavingRef] = useState(false);

  const selectedVersion =
    versions.find((v) => v.id === selectedVersionId) ?? null;
  const isOfficialSelected = selectedVersion?.created_by === null;

  async function selectVersion(versionId: string) {
    setSelectedVersionId(versionId);
    setErrorMessage(null);
    setStatusMessage(null);
    setEditingOutcomeId(null);
    setEditingRefId(null);
    setLoadingDetails(true);

    try {
      const [outcomesRes, refsRes] = await Promise.all([
        fetch(`/api/curriculum/versions/${versionId}/outcomes`),
        fetch(`/api/curriculum/versions/${versionId}/references`),
      ]);
      const outcomesJson = (await outcomesRes.json()) as {
        success: boolean;
        data?: LearningOutcomeRecord[];
        error?: { message?: string };
      };
      const refsJson = (await refsRes.json()) as {
        success: boolean;
        data?: CurriculumReferenceRecord[];
        error?: { message?: string };
      };

      if (!outcomesRes.ok || !outcomesJson.success) {
        setErrorMessage(
          outcomesJson.error?.message || "Gagal memuat daftar CP."
        );
        return;
      }
      if (!refsRes.ok || !refsJson.success) {
        setErrorMessage(
          refsJson.error?.message || "Gagal memuat daftar referensi."
        );
        return;
      }

      setOutcomes(outcomesJson.data ?? []);
      setReferences(refsJson.data ?? []);
    } catch {
      setErrorMessage("Gagal terhubung ke server saat memuat detail kurikulum.");
    } finally {
      setLoadingDetails(false);
    }
  }

  async function handleCreateVersion(event: React.FormEvent) {
    event.preventDefault();
    setSavingVersion(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const yearNum = effectiveYear.trim() ? Number(effectiveYear) : null;
      const res = await fetch("/api/curriculum/versions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: versionName,
          version: versionCode,
          effective_year: Number.isNaN(yearNum) ? null : yearNum,
          source_name: sourceName,
          source_url: sourceUrl || undefined,
        }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: CurriculumVersionRecord;
        error?: { message?: string };
      };

      if (!res.ok || !json.success || !json.data) {
        setErrorMessage(
          json.error?.message || "Gagal membuat versi kurikulum baru."
        );
        return;
      }

      const created = json.data;
      setVersions((prev) => [created, ...prev]);
      setVersionName("");
      setVersionCode("");
      setSourceName("");
      setSourceUrl("");
      setShowVersionForm(false);
      setSelectedVersionId(created.id);
      setOutcomes([]);
      setReferences([]);
      setStatusMessage(`Versi kurikulum "${created.name}" berhasil dibuat.`);
    } catch {
      setErrorMessage("Gagal terhubung ke server saat membuat versi kurikulum.");
    } finally {
      setSavingVersion(false);
    }
  }

  function startEditOutcome(outcome: LearningOutcomeRecord) {
    setEditingOutcomeId(outcome.id);
    setCpSubject(outcome.subject);
    setCpPhase(outcome.phase === "F" ? "F" : "E");
    setCpElement(outcome.element ?? "");
    setCpDescription(outcome.description);
    setCpSourceRef(outcome.source_reference ?? "");
  }

  function resetOutcomeForm() {
    setEditingOutcomeId(null);
    setCpSubject("Informatika");
    setCpPhase("E");
    setCpElement("");
    setCpDescription("");
    setCpSourceRef("");
  }

  async function handleSaveOutcome(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedVersionId) return;
    setSavingOutcome(true);
    setErrorMessage(null);
    setStatusMessage(null);

    const payload = {
      subject: cpSubject,
      phase: cpPhase,
      element: cpElement || undefined,
      description: cpDescription,
      source_reference: cpSourceRef || undefined,
    };

    try {
      const endpoint = editingOutcomeId
        ? `/api/outcomes/${editingOutcomeId}`
        : `/api/curriculum/versions/${selectedVersionId}/outcomes`;
      const method = editingOutcomeId ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: LearningOutcomeRecord;
        error?: { message?: string };
      };

      if (!res.ok || !json.success || !json.data) {
        setErrorMessage(
          json.error?.message || "Gagal menyimpan Capaian Pembelajaran (CP)."
        );
        return;
      }

      const saved = json.data;
      setOutcomes((prev) =>
        editingOutcomeId
          ? prev.map((item) => (item.id === saved.id ? saved : item))
          : [...prev, saved]
      );
      resetOutcomeForm();
      setStatusMessage(
        editingOutcomeId ? "CP berhasil diperbarui." : "CP berhasil ditambahkan."
      );
    } catch {
      setErrorMessage("Gagal terhubung ke server saat menyimpan CP.");
    } finally {
      setSavingOutcome(false);
    }
  }

  async function handleDeleteOutcome(outcomeId: string) {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/outcomes/${outcomeId}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as {
        success: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !json.success) {
        setErrorMessage(json.error?.message || "Gagal menghapus CP.");
        return;
      }
      setOutcomes((prev) => prev.filter((item) => item.id !== outcomeId));
      setStatusMessage("CP berhasil dihapus.");
    } catch {
      setErrorMessage("Gagal terhubung ke server saat menghapus CP.");
    }
  }

  function startEditReference(ref: CurriculumReferenceRecord) {
    setEditingRefId(ref.id);
    setRefTitle(ref.title);
    setRefType(ref.reference_type);
    setRefSourceName(ref.source_name);
    setRefSourceUrl(ref.source_url ?? "");
    setRefPage(ref.page_or_section ?? "");
    setRefNote(ref.note ?? "");
  }

  function resetReferenceForm() {
    setEditingRefId(null);
    setRefTitle("");
    setRefType("curriculum_document");
    setRefSourceName("");
    setRefSourceUrl("");
    setRefPage("");
    setRefNote("");
  }

  async function handleSaveReference(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedVersionId) return;
    setSavingRef(true);
    setErrorMessage(null);
    setStatusMessage(null);

    const payload = {
      title: refTitle,
      reference_type: refType,
      source_name: refSourceName,
      source_url: refSourceUrl || undefined,
      page_or_section: refPage || undefined,
      note: refNote || undefined,
    };

    try {
      const endpoint = editingRefId
        ? `/api/curriculum/references/${editingRefId}`
        : `/api/curriculum/versions/${selectedVersionId}/references`;
      const method = editingRefId ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: CurriculumReferenceRecord;
        error?: { message?: string };
      };

      if (!res.ok || !json.success || !json.data) {
        setErrorMessage(
          json.error?.message || "Gagal menyimpan referensi kurikulum."
        );
        return;
      }

      const saved = json.data;
      setReferences((prev) =>
        editingRefId
          ? prev.map((item) => (item.id === saved.id ? saved : item))
          : [saved, ...prev]
      );
      resetReferenceForm();
      setStatusMessage(
        editingRefId
          ? "Referensi berhasil diperbarui."
          : "Referensi berhasil ditambahkan."
      );
    } catch {
      setErrorMessage("Gagal terhubung ke server saat menyimpan referensi.");
    } finally {
      setSavingRef(false);
    }
  }

  async function handleDeleteReference(referenceId: string) {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/curriculum/references/${referenceId}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as {
        success: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !json.success) {
        setErrorMessage(json.error?.message || "Gagal menghapus referensi.");
        return;
      }
      setReferences((prev) => prev.filter((item) => item.id !== referenceId));
      setStatusMessage("Referensi berhasil dihapus.");
    } catch {
      setErrorMessage("Gagal terhubung ke server saat menghapus referensi.");
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Curriculum Hub
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Kelola versi kurikulum, Capaian Pembelajaran (CP), dan referensi
            sumber yang terverifikasi. Data resmi bersifat hanya-baca.
          </p>
        </div>
        <Button onClick={() => setShowVersionForm((prev) => !prev)}>
          <Plus aria-hidden="true" />
          {showVersionForm ? "Tutup Form Versi" : "Versi Kurikulum Baru"}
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

      {showVersionForm ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Tambah Versi Kurikulum (Milik Pengguna)
            </CardTitle>
            <CardDescription>
              Catat nama dokumen, versi, tahun berlaku, dan sumber resmi agar
              setiap CP punya jejak rujukan yang jelas.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleCreateVersion}
              className="grid gap-4 sm:grid-cols-2"
            >
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="cv_name">Nama Dokumen Kurikulum</Label>
                <Input
                  id="cv_name"
                  required
                  value={versionName}
                  onChange={(e) => setVersionName(e.target.value)}
                  placeholder="Contoh: CP Informatika Kurikulum Merdeka SMA/SMK"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cv_version">Versi / Nomor Regulasi</Label>
                <Input
                  id="cv_version"
                  required
                  value={versionCode}
                  onChange={(e) => setVersionCode(e.target.value)}
                  placeholder="Contoh: Revisi 2025 / SK BSKAP"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cv_year">Tahun Berlaku</Label>
                <Input
                  id="cv_year"
                  type="number"
                  min={2000}
                  max={2100}
                  value={effectiveYear}
                  onChange={(e) => setEffectiveYear(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cv_source">Nama Sumber</Label>
                <Input
                  id="cv_source"
                  required
                  value={sourceName}
                  onChange={(e) => setSourceName(e.target.value)}
                  placeholder="Contoh: Kemendikdasmen / BSKAP"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cv_url">URL Sumber (Opsional)</Label>
                <Input
                  id="cv_url"
                  type="url"
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder="https://..."
                />
              </div>
              <div className="flex justify-end gap-2 sm:col-span-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowVersionForm(false)}
                >
                  Batal
                </Button>
                <Button type="submit" disabled={savingVersion}>
                  {savingVersion ? (
                    <>
                      <Loader2 className="animate-spin" aria-hidden="true" />
                      Menyimpan...
                    </>
                  ) : (
                    "Simpan Versi Kurikulum"
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Daftar Versi Kurikulum */}
        <section className="space-y-3 lg:col-span-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Versi Kurikulum ({versions.length})
          </h2>

          {versions.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-sm text-muted-foreground">
                Belum ada versi kurikulum. Buat versi kurikulum pertama Anda di
                atas untuk mulai memasukkan CP dan referensi.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2.5">
              {versions.map((cv) => {
                const isSelected = cv.id === selectedVersionId;
                const isOfficial = cv.created_by === null;
                return (
                  <button
                    key={cv.id}
                    type="button"
                    onClick={() => selectVersion(cv.id)}
                    className={`w-full rounded-xl border p-4 text-left transition-colors ${
                      isSelected
                        ? "border-primary bg-primary/5 shadow-xs"
                        : "border-border bg-card hover:border-primary/40"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-foreground">{cv.name}</p>
                      <Badge variant={isOfficial ? "default" : "secondary"}>
                        {isOfficial ? "Resmi" : "Pribadi"}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {cv.version}
                      {cv.effective_year ? ` · ${cv.effective_year}` : ""}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Sumber: {cv.source_name}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Detail CP & Referensi */}
        <section className="space-y-6 lg:col-span-8">
          {!selectedVersion ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <BookOpen className="mb-2 size-8 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  Pilih salah satu versi kurikulum di sisi kiri untuk melihat
                  atau mengelola CP dan referensinya.
                </p>
              </CardContent>
            </Card>
          ) : loadingDetails ? (
            <Card>
              <CardContent className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin text-primary" />
                <span>Memuat CP dan referensi...</span>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Panel CP (Learning Outcomes) */}
              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-lg">
                        Capaian Pembelajaran (CP) — Fase E &amp; F
                      </CardTitle>
                      <CardDescription>
                        {selectedVersion.name} ({selectedVersion.version})
                      </CardDescription>
                    </div>
                    {isOfficialSelected ? (
                      <Badge variant="muted" className="gap-1">
                        <Lock className="size-3" aria-hidden="true" />
                        Resmi · Hanya-Baca
                      </Badge>
                    ) : null}
                  </div>
                </CardHeader>
                <CardContent className="space-y-5">
                  {outcomes.length === 0 ? (
                    <p className="rounded-md border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
                      Belum ada CP pada versi kurikulum ini.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {outcomes.map((outcome) => (
                        <div
                          key={outcome.id}
                          className="rounded-lg border border-border bg-background/60 p-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge variant="default">
                                Fase {outcome.phase}
                              </Badge>
                              {outcome.element ? (
                                <Badge variant="outline">
                                  {outcome.element}
                                </Badge>
                              ) : null}
                              <span className="text-xs text-muted-foreground">
                                {outcome.subject}
                              </span>
                            </div>
                            {!isOfficialSelected ? (
                              <div className="flex items-center gap-1">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => startEditOutcome(outcome)}
                                >
                                  <Pencil className="size-3.5" />
                                  Edit
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="text-destructive hover:text-destructive"
                                  onClick={() =>
                                    handleDeleteOutcome(outcome.id)
                                  }
                                >
                                  <Trash2 className="size-3.5" />
                                  Hapus
                                </Button>
                              </div>
                            ) : null}
                          </div>
                          <p className="mt-2.5 text-sm leading-relaxed text-foreground">
                            {outcome.description}
                          </p>
                          {outcome.source_reference ? (
                            <p className="mt-2 text-xs text-muted-foreground">
                              Rujukan: {outcome.source_reference}
                            </p>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  )}

                  {!isOfficialSelected ? (
                    <form
                      onSubmit={handleSaveOutcome}
                      className="space-y-3 rounded-lg border border-border bg-muted/30 p-4"
                    >
                      <h3 className="text-sm font-semibold text-foreground">
                        {editingOutcomeId
                          ? "Edit Capaian Pembelajaran (CP)"
                          : "Tambah Capaian Pembelajaran (CP)"}
                      </h3>
                      <div className="grid gap-3 sm:grid-cols-3">
                        <div className="space-y-1">
                          <Label htmlFor="cp_phase">Fase</Label>
                          <select
                            id="cp_phase"
                            className={SELECT_CLASS_NAME}
                            value={cpPhase}
                            onChange={(e) =>
                              setCpPhase(e.target.value as "E" | "F")
                            }
                          >
                            {PHASES.map((phase) => (
                              <option key={phase} value={phase}>
                                Fase {phase}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor="cp_subject">Mata Pelajaran</Label>
                          <Input
                            id="cp_subject"
                            required
                            value={cpSubject}
                            onChange={(e) => setCpSubject(e.target.value)}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor="cp_element">Elemen (Opsional)</Label>
                          <Input
                            id="cp_element"
                            value={cpElement}
                            onChange={(e) => setCpElement(e.target.value)}
                            placeholder="Mis. Berpikir Komputasional"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <Label htmlFor="cp_description">Teks CP</Label>
                        <Textarea
                          id="cp_description"
                          required
                          value={cpDescription}
                          onChange={(e) => setCpDescription(e.target.value)}
                          placeholder="Salin teks CP dari dokumen resmi atau kurikulum satuan pendidikan Anda..."
                        />
                      </div>

                      <div className="space-y-1">
                        <Label htmlFor="cp_source_ref">
                          Nomor Butir / Halaman Sumber (Opsional)
                        </Label>
                        <Input
                          id="cp_source_ref"
                          value={cpSourceRef}
                          onChange={(e) => setCpSourceRef(e.target.value)}
                          placeholder="Contoh: Bagian XI.D.2.1 hal. 6"
                        />
                      </div>

                      <div className="flex justify-end gap-2">
                        {editingOutcomeId ? (
                          <Button
                            type="button"
                            variant="outline"
                            onClick={resetOutcomeForm}
                          >
                            Batal Edit
                          </Button>
                        ) : null}
                        <Button type="submit" disabled={savingOutcome}>
                          {savingOutcome ? (
                            <>
                              <Loader2 className="animate-spin" />
                              Menyimpan...
                            </>
                          ) : editingOutcomeId ? (
                            "Perbarui CP"
                          ) : (
                            "Tambah CP"
                          )}
                        </Button>
                      </div>
                    </form>
                  ) : null}
                </CardContent>
              </Card>

              {/* Panel Referensi Kurikulum (P3-T7) */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <FileText className="size-5 text-primary" />
                    Referensi Sumber Kurikulum
                  </CardTitle>
                  <CardDescription>
                    Daftar regulasi, dokumen, dan halaman yang dapat dikutip
                    pada modul ajar (sumber resmi untuk pencegahan halusinasi
                    referensi).
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  {references.length === 0 ? (
                    <p className="rounded-md border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
                      Belum ada referensi tercatat pada versi kurikulum ini.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {references.map((ref) => {
                        const isOfficialRef = ref.created_by === null;
                        return (
                          <div
                            key={ref.id}
                            className="rounded-lg border border-border bg-background/60 p-4"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="font-medium text-foreground">
                                    {ref.title}
                                  </p>
                                  <Badge variant="outline">
                                    {REFERENCE_TYPE_LABELS[ref.reference_type]}
                                  </Badge>
                                  {isOfficialRef ? (
                                    <Badge variant="muted">Resmi</Badge>
                                  ) : null}
                                </div>
                                <p className="mt-1 text-xs text-muted-foreground">
                                  Sumber: {ref.source_name}
                                  {ref.page_or_section
                                    ? ` · ${ref.page_or_section}`
                                    : ""}
                                </p>
                              </div>

                              {!isOfficialRef ? (
                                <div className="flex items-center gap-1">
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => startEditReference(ref)}
                                  >
                                    <Pencil className="size-3.5" />
                                    Edit
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="text-destructive hover:text-destructive"
                                    onClick={() =>
                                      handleDeleteReference(ref.id)
                                    }
                                  >
                                    <Trash2 className="size-3.5" />
                                    Hapus
                                  </Button>
                                </div>
                              ) : null}
                            </div>

                            {ref.note ? (
                              <p className="mt-2 text-xs text-muted-foreground">
                                {ref.note}
                              </p>
                            ) : null}

                            {ref.source_url ? (
                              <a
                                href={ref.source_url}
                                target="_blank"
                                rel="noreferrer"
                                className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                              >
                                Buka tautan sumber
                                <ExternalLink className="size-3" />
                              </a>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <form
                    onSubmit={handleSaveReference}
                    className="space-y-3 rounded-lg border border-border bg-muted/30 p-4"
                  >
                    <h3 className="text-sm font-semibold text-foreground">
                      {editingRefId
                        ? "Edit Referensi Kurikulum"
                        : "Tambah Referensi Sumber"}
                    </h3>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label htmlFor="ref_title">Judul Referensi</Label>
                        <Input
                          id="ref_title"
                          required
                          value={refTitle}
                          onChange={(e) => setRefTitle(e.target.value)}
                          placeholder="Contoh: Buku Guru Informatika Kelas X"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="ref_type">Jenis Referensi</Label>
                        <select
                          id="ref_type"
                          className={SELECT_CLASS_NAME}
                          value={refType}
                          onChange={(e) =>
                            setRefType(e.target.value as ReferenceType)
                          }
                        >
                          {REFERENCE_TYPES.map((type) => (
                            <option key={type} value={type}>
                              {REFERENCE_TYPE_LABELS[type]}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="ref_source">Penerbit / Sumber</Label>
                        <Input
                          id="ref_source"
                          required
                          value={refSourceName}
                          onChange={(e) => setRefSourceName(e.target.value)}
                          placeholder="Contoh: Kemendikbudristek / BSKAP"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="ref_page">
                          Halaman / Bagian (Opsional)
                        </Label>
                        <Input
                          id="ref_page"
                          value={refPage}
                          onChange={(e) => setRefPage(e.target.value)}
                          placeholder="Contoh: Bab 2, hal. 45–52"
                        />
                      </div>
                      <div className="space-y-1 sm:col-span-2">
                        <Label htmlFor="ref_url">URL Sumber (Opsional)</Label>
                        <Input
                          id="ref_url"
                          type="url"
                          value={refSourceUrl}
                          onChange={(e) => setRefSourceUrl(e.target.value)}
                          placeholder="https://..."
                        />
                      </div>
                      <div className="space-y-1 sm:col-span-2">
                        <Label htmlFor="ref_note">Catatan (Opsional)</Label>
                        <Textarea
                          id="ref_note"
                          value={refNote}
                          onChange={(e) => setRefNote(e.target.value)}
                          placeholder="Ringkasan bagian relevan yang dikutip..."
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      {editingRefId ? (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={resetReferenceForm}
                        >
                          Batal Edit
                        </Button>
                      ) : null}
                      <Button type="submit" disabled={savingRef}>
                        {savingRef ? (
                          <>
                            <Loader2 className="animate-spin" />
                            Menyimpan...
                          </>
                        ) : editingRefId ? (
                          "Perbarui Referensi"
                        ) : (
                          "Tambah Referensi"
                        )}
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
