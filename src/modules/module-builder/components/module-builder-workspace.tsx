"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Clock,
  Copy,
  History,
  Loader2,
  RefreshCw,
  Save,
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  MODULE_STATUSES,
  MODULE_STATUS_LABELS,
  SECTION_DEFINITION_MAP,
  SECTION_STATUS_LABELS,
  type ModuleStatus,
  type SectionContent,
  type SectionStatus,
  type TiptapSectionContent,
} from "@/schemas/module";
import type { AIGenerationRecord } from "@/services/ai/generators/generation.service";
import type {
  CurriculumReferenceRecord,
  LearningObjectiveRecord,
} from "@/services/curriculum/curriculum.service";
import type {
  ModuleSectionRecord,
  ModuleVersionRecord,
  ModuleWithSections,
} from "@/services/modules/module.service";
import type { ProjectRecord } from "@/services/projects/project.service";
import { cn } from "@/lib/utils";
import { AIAssistantPanel } from "./ai-assistant-panel";
import { StructuredSectionEditor } from "./structured-section-editor";
import { TiptapSectionEditor } from "./tiptap-section-editor";

interface ModuleBuilderWorkspaceProps {
  initialModule: ModuleWithSections;
  project: ProjectRecord;
  objectives: LearningObjectiveRecord[];
  curriculumReferences: CurriculumReferenceRecord[];
  initialVersions: ModuleVersionRecord[];
  initialAIGenerations: AIGenerationRecord[];
}

type SaveState = "saved" | "dirty" | "saving" | "conflict" | "error";

export function ModuleBuilderWorkspace({
  initialModule,
  project,
  objectives,
  curriculumReferences,
  initialVersions,
  initialAIGenerations,
}: ModuleBuilderWorkspaceProps) {
  const router = useRouter();
  const [moduleData, setModuleData] =
    useState<ModuleWithSections>(initialModule);
  const [versions, setVersions] =
    useState<ModuleVersionRecord[]>(initialVersions);
  const [activeSectionId, setActiveSectionId] = useState<string>(
    initialModule.sections[0]?.id ?? ""
  );

  const [moduleTitle, setModuleTitle] = useState(initialModule.title);
  const [moduleStatus, setModuleStatus] = useState<ModuleStatus>(
    initialModule.status
  );
  const [savingMeta, setSavingMeta] = useState(false);

  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  // Snapshot dialog state
  const [versionDialogOpen, setVersionDialogOpen] = useState(false);
  const [versionLabel, setVersionLabel] = useState("");
  const [savingVersion, setSavingVersion] = useState(false);
  const [historyDialogOpen, setHistoryDialogOpen] = useState(false);
  const [duplicating, setDuplicating] = useState(false);

  // Local draft content untuk section aktif
  const activeSection =
    moduleData.sections.find((s) => s.id === activeSectionId) ??
    moduleData.sections[0];

  const [draftContent, setDraftContent] = useState<SectionContent | null>(
    activeSection?.content ?? null
  );
  const [editorRevision, setEditorRevision] = useState(0);

  const dirtyRef = useRef(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeSectionRef = useRef<ModuleSectionRecord | undefined>(
    activeSection
  );
  const draftContentRef = useRef<SectionContent | null>(draftContent);

  useEffect(() => {
    activeSectionRef.current = activeSection;
  }, [activeSection]);

  useEffect(() => {
    draftContentRef.current = draftContent;
  }, [draftContent]);

  const persistActiveSection = useCallback(
    async (explicitStatus?: SectionStatus) => {
      const section = activeSectionRef.current;
      const contentToSave = draftContentRef.current;
      if (!section || !contentToSave) return;

      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }

      setSaveState("saving");
      setErrorMessage(null);

      try {
        const res = await fetch(`/api/sections/${section.id}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "If-Match": section.updated_at,
          },
          body: JSON.stringify({
            content: contentToSave,
            ...(explicitStatus ? { status: explicitStatus } : {}),
          }),
        });

        const json = (await res.json()) as {
          success: boolean;
          data?: ModuleSectionRecord;
          error?: { code?: string; message?: string };
        };

        if (res.status === 409 || json.error?.code === "CONFLICT") {
          setSaveState("conflict");
          setErrorMessage(
            json.error?.message ||
              "Konflik penyimpanan terdeteksi: bagian ini diubah di tab lain. Muat ulang versi terbaru."
          );
          return;
        }

        if (!res.ok || !json.success || !json.data) {
          setSaveState("error");
          setErrorMessage(
            json.error?.message || "Gagal menyimpan bagian modul."
          );
          return;
        }

        const saved = json.data;
        dirtyRef.current = false;
        setModuleData((prev) => ({
          ...prev,
          sections: prev.sections.map((s) => (s.id === saved.id ? saved : s)),
        }));
        setSaveState("saved");
        setLastSavedAt(
          new Date().toLocaleTimeString("id-ID", {
            hour: "2-digit",
            minute: "2-digit",
          })
        );
      } catch {
        setSaveState("error");
        setErrorMessage(
          "Koneksi terputus saat menyimpan. Draft lokal Anda tetap aman — coba simpan ulang."
        );
      }
    },
    []
  );

  // Bersihkan timer saat unmount
  useEffect(() => {
    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  function handleSelectSection(nextSection: ModuleSectionRecord) {
    if (nextSection.id === activeSection?.id) return;
    if (dirtyRef.current && saveState !== "conflict") {
      void persistActiveSection();
    }
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    dirtyRef.current = false;
    setActiveSectionId(nextSection.id);
    setDraftContent(nextSection.content);
    setEditorRevision((r) => r + 1);
    setSaveState("saved");
    setErrorMessage(null);
  }

  function handleContentChange(nextContent: SectionContent) {
    setDraftContent(nextContent);
    draftContentRef.current = nextContent;
    dirtyRef.current = true;

    if (saveState === "conflict") return;

    setSaveState("dirty");
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
    }
    // Autosave debounce 2 detik (P4-T6)
    saveTimerRef.current = setTimeout(() => {
      void persistActiveSection();
    }, 2000);
  }

  async function handleReloadLatestFromServer() {
    setErrorMessage(null);
    setInfoMessage(null);
    try {
      const res = await fetch(`/api/modules/${moduleData.id}`);
      const json = (await res.json()) as {
        success: boolean;
        data?: ModuleWithSections;
        error?: { message?: string };
      };
      if (!res.ok || !json.success || !json.data) {
        setErrorMessage(
          json.error?.message || "Gagal memuat ulang versi terbaru modul."
        );
        return;
      }
      setModuleData(json.data);
      const refreshedActive =
        json.data.sections.find((s) => s.id === activeSectionId) ??
        json.data.sections[0];
      if (refreshedActive) {
        setDraftContent(refreshedActive.content);
        setEditorRevision((r) => r + 1);
      }
      dirtyRef.current = false;
      setSaveState("saved");
      setInfoMessage("Versi terbaru dari server berhasil dimuat ulang.");
    } catch {
      setErrorMessage("Gagal menghubungi server saat memuat ulang.");
    }
  }

  async function handleSaveModuleMeta() {
    setSavingMeta(true);
    setErrorMessage(null);
    setInfoMessage(null);
    try {
      const res = await fetch(`/api/modules/${moduleData.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: moduleTitle, status: moduleStatus }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: ModuleWithSections;
        error?: { message?: string };
      };
      if (!res.ok || !json.success || !json.data) {
        setErrorMessage(json.error?.message || "Gagal memperbarui judul modul.");
        return;
      }
      setModuleData((prev) => ({
        ...prev,
        title: json.data!.title,
        status: json.data!.status,
      }));
      setInfoMessage("Identitas modul diperbarui.");
    } catch {
      setErrorMessage("Gagal menghubungi server saat memperbarui modul.");
    } finally {
      setSavingMeta(false);
    }
  }

  async function handleCreateSnapshot(event: React.FormEvent) {
    event.preventDefault();
    if (dirtyRef.current) {
      await persistActiveSection();
    }
    setSavingVersion(true);
    setErrorMessage(null);
    setInfoMessage(null);
    try {
      const res = await fetch(`/api/modules/${moduleData.id}/versions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: versionLabel || undefined }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: ModuleVersionRecord;
        error?: { message?: string };
      };
      if (!res.ok || !json.success || !json.data) {
        setErrorMessage(json.error?.message || "Gagal menyimpan snapshot versi.");
        return;
      }
      const created = json.data;
      setVersions((prev) => [created, ...prev]);
      setModuleData((prev) => ({
        ...prev,
        version_number: created.version_number + 1,
      }));
      setVersionLabel("");
      setVersionDialogOpen(false);
      setInfoMessage(`Versi v${created.version_number} berhasil disimpan.`);
    } catch {
      setErrorMessage("Gagal terhubung ke server saat menyimpan versi.");
    } finally {
      setSavingVersion(false);
    }
  }

  async function handleDuplicateModule() {
    setDuplicating(true);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/modules/${moduleData.id}/duplicate`, {
        method: "POST",
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: ModuleWithSections;
        error?: { message?: string };
      };
      if (!res.ok || !json.success || !json.data) {
        setErrorMessage(json.error?.message || "Gagal menduplikasi modul.");
        return;
      }
      router.push(`/modules/${json.data.id}`);
      router.refresh();
    } catch {
      setErrorMessage("Gagal menghubungi server saat menduplikasi modul.");
    } finally {
      setDuplicating(false);
    }
  }

  const filledCount = moduleData.sections.filter(
    (s) => s.status !== "empty"
  ).length;
  const activeDef = activeSection
    ? SECTION_DEFINITION_MAP.get(activeSection.section_type)
    : undefined;

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <header className="space-y-4 rounded-xl border border-border bg-card p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href={`/projects/${project.id}/modules`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Modul Proyek: {project.name}
          </Link>

          {/* Indikator status autosave (P4-T6) */}
          <div className="flex items-center gap-2 text-xs">
            {saveState === "saving" ? (
              <span className="inline-flex items-center gap-1.5 text-primary">
                <Loader2 className="size-3.5 animate-spin" />
                Menyimpan otomatis...
              </span>
            ) : saveState === "dirty" ? (
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <Clock className="size-3.5" />
                Perubahan belum disimpan...
              </span>
            ) : saveState === "conflict" ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-destructive">
                <AlertTriangle className="size-3.5" />
                Konflik versi terdeteksi
              </span>
            ) : saveState === "error" ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-destructive">
                <AlertTriangle className="size-3.5" />
                Gagal menyimpan
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <CheckCircle2 className="size-3.5 text-primary" />
                {lastSavedAt ? `Tersimpan ${lastSavedAt}` : "Tersimpan"}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <Input
              value={moduleTitle}
              onChange={(e) => setModuleTitle(e.target.value)}
              aria-label="Judul Modul Ajar"
              className="max-w-md font-semibold"
            />
            <select
              value={moduleStatus}
              onChange={(e) => setModuleStatus(e.target.value as ModuleStatus)}
              aria-label="Status Modul"
              className="h-10 rounded-md border border-input bg-card px-3 text-sm text-foreground"
            >
              {MODULE_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {MODULE_STATUS_LABELS[status]}
                </option>
              ))}
            </select>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleSaveModuleMeta}
              disabled={savingMeta}
            >
              {savingMeta ? "Menyimpan..." : "Update Judul"}
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Dialog
              open={versionDialogOpen}
              onOpenChange={setVersionDialogOpen}
            >
              <DialogTrigger asChild>
                <Button type="button" variant="outline" size="sm">
                  <Save className="size-4" />
                  Simpan Versi
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Simpan Snapshot Versi Modul</DialogTitle>
                  <DialogDescription>
                    Menyimpan salinan utuh seluruh 12 bagian modul sebagai
                    snapshot permanen (v{moduleData.version_number}).
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleCreateSnapshot} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="version_label">
                      Label Versi (Opsional)
                    </Label>
                    <Input
                      id="version_label"
                      value={versionLabel}
                      onChange={(e) => setVersionLabel(e.target.value)}
                      placeholder="Contoh: Draft awal sebelum review MGMP"
                    />
                  </div>
                  <DialogFooter>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setVersionDialogOpen(false)}
                    >
                      Batal
                    </Button>
                    <Button type="submit" disabled={savingVersion}>
                      {savingVersion ? "Menyimpan..." : "Simpan Snapshot"}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>

            <Dialog
              open={historyDialogOpen}
              onOpenChange={setHistoryDialogOpen}
            >
              <DialogTrigger asChild>
                <Button type="button" variant="outline" size="sm">
                  <History className="size-4" />
                  Riwayat ({versions.length})
                </Button>
              </DialogTrigger>
              <DialogContent className="max-h-[80vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Riwayat Versi Modul</DialogTitle>
                  <DialogDescription>
                    Snapshot versi bersifat permanen untuk melacak perubahan
                    penting modul ajar.
                  </DialogDescription>
                </DialogHeader>
                {versions.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">
                    Belum ada snapshot versi tersimpan. Gunakan tombol
                    &ldquo;Simpan Versi&rdquo; untuk membuat snapshot pertama.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {versions.map((ver) => (
                      <div
                        key={ver.id}
                        className="rounded-lg border border-border bg-muted/30 p-3 text-sm"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant="default">v{ver.version_number}</Badge>
                          <span className="text-xs text-muted-foreground">
                            {new Date(ver.created_at).toLocaleString("id-ID")}
                          </span>
                        </div>
                        <p className="mt-1.5 font-medium text-foreground">
                          {ver.label || ver.snapshot.module.title}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {ver.snapshot.sections.filter((s) => s.status !== "empty").length}
                          /{ver.snapshot.sections.length} bagian terisi
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </DialogContent>
            </Dialog>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDuplicateModule}
              disabled={duplicating}
            >
              <Copy className="size-4" />
              {duplicating ? "Menduplikasi..." : "Duplikasi"}
            </Button>

            <Button asChild size="sm" variant="secondary">
              <Link href={`/modules/${moduleData.id}/activities`}>
                Rancang Aktivitas
              </Link>
            </Button>

            <Button asChild size="sm" variant="outline">
              <Link href={`/modules/${moduleData.id}/assessments`}>
                Susun Asesmen
              </Link>
            </Button>

            <Button asChild size="sm" variant="outline">
              <Link href={`/modules/${moduleData.id}/audit`}>
                Audit Modul
              </Link>
            </Button>

            <Button asChild size="sm">
              <Link href={`/modules/${moduleData.id}/export`}>
                Pratinjau & Ekspor
              </Link>
            </Button>
          </div>
        </div>
      </header>

      {errorMessage ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <span>{errorMessage}</span>
          {saveState === "conflict" ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleReloadLatestFromServer}
            >
              <RefreshCw className="size-3.5" />
              Muat Ulang Versi Terbaru
            </Button>
          ) : null}
        </div>
      ) : null}

      {infoMessage ? (
        <div
          role="status"
          className="rounded-lg border border-primary/30 bg-primary/10 px-4 py-3 text-sm text-foreground"
        >
          {infoMessage}
        </div>
      ) : null}

      {/* Layout 3 Panel Module Builder (PRD §13) */}
      <div className="grid gap-5 xl:grid-cols-12">
        {/* Panel Kiri: Navigasi 12 Section & Kelengkapan */}
        <aside className="space-y-3 xl:col-span-3">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Bagian Modul Ajar</CardTitle>
              <CardDescription>
                {filledCount} dari {moduleData.sections.length} bagian terisi
              </CardDescription>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full bg-primary transition-all"
                  style={{
                    width: `${
                      moduleData.sections.length > 0
                        ? Math.round(
                            (filledCount / moduleData.sections.length) * 100
                          )
                        : 0
                    }%`,
                  }}
                />
              </div>
            </CardHeader>
            <CardContent className="space-y-1 p-3 pt-0">
              {moduleData.sections.map((section) => {
                const isActive = section.id === activeSection?.id;
                return (
                  <button
                    key={section.id}
                    type="button"
                    onClick={() => handleSelectSection(section)}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-xs transition-colors",
                      isActive
                        ? "bg-primary/10 font-semibold text-primary"
                        : "text-foreground/80 hover:bg-muted"
                    )}
                  >
                    <span className="truncate">
                      {section.sequence_number}. {section.title}
                    </span>
                    <Badge
                      variant={
                        section.status === "approved"
                          ? "secondary"
                          : section.status === "draft"
                            ? "default"
                            : "muted"
                      }
                      className="shrink-0 text-[10px]"
                    >
                      {SECTION_STATUS_LABELS[section.status]}
                    </Badge>
                  </button>
                );
              })}
            </CardContent>
          </Card>
        </aside>

        {/* Panel Tengah: Editor Section Aktif */}
        <section className="space-y-4 xl:col-span-6">
          {activeSection && draftContent ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-foreground">
                    {activeSection.sequence_number}. {activeSection.title}
                  </h2>
                  {activeDef ? (
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {activeDef.description}
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={saveState === "saving" || saveState === "conflict"}
                    onClick={() =>
                      void persistActiveSection(
                        activeSection.status === "approved"
                          ? "draft"
                          : "approved"
                      )
                    }
                  >
                    <CheckCircle2 className="size-3.5" />
                    {activeSection.status === "approved"
                      ? "Kembalikan ke Draft"
                      : "Setujui Bagian"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={saveState === "saving" || saveState === "conflict"}
                    onClick={() => void persistActiveSection()}
                  >
                    {saveState === "saving" ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Save className="size-3.5" />
                    )}
                    Simpan
                  </Button>
                </div>
              </div>

              {draftContent.format === "tiptap" ? (
                <TiptapSectionEditor
                  key={`${activeSection.id}-${editorRevision}`}
                  value={draftContent as TiptapSectionContent}
                  placeholder={
                    activeDef?.placeholder || "Tuliskan isi bagian modul ini..."
                  }
                  onChange={handleContentChange}
                />
              ) : (
                <StructuredSectionEditor
                  key={`${activeSection.id}-${editorRevision}`}
                  sectionType={activeSection.section_type}
                  value={draftContent}
                  curriculumReferences={curriculumReferences}
                  onChange={handleContentChange}
                />
              )}
            </>
          ) : (
            <Card>
              <CardContent className="py-12 text-center text-sm text-muted-foreground">
                Pilih salah satu bagian modul di panel kiri untuk mulai
                menyunting.
              </CardContent>
            </Card>
          )}
        </section>

        {/* Panel Kanan: AI Assistant (Phase 5) + Referensi TP Proyek */}
        <aside className="space-y-4 xl:col-span-3">
          {activeSection ? (
            <AIAssistantPanel
              projectId={project.id}
              moduleId={moduleData.id}
              activeSectionType={activeSection.section_type}
              activeSectionTitle={activeSection.title}
              initialHistory={initialAIGenerations}
              onDraftApproved={async ({ snapshotCreated }) => {
                await handleReloadLatestFromServer();
                if (snapshotCreated) {
                  try {
                    const vRes = await fetch(
                      `/api/modules/${moduleData.id}/versions`
                    );
                    const vJson = (await vRes.json()) as {
                      success: boolean;
                      data?: ModuleVersionRecord[];
                    };
                    if (vRes.ok && vJson.success && vJson.data) {
                      setVersions(vJson.data);
                    }
                  } catch {
                    // Abaikan jika refresh riwayat versi sekunder gagal
                  }
                }
              }}
            />
          ) : null}

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-1.5 text-sm">
                <BookOpen className="size-4 text-primary" />
                Acuan TP Proyek ({objectives.length})
              </CardTitle>
              <CardDescription className="text-xs">
                Fase {project.phase} · Kelas {project.grade} ·{" "}
                {project.allocation_minutes} menit
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {objectives.length === 0 ? (
                <div className="space-y-2 text-xs text-muted-foreground">
                  <p>Belum ada TP di proyek ini.</p>
                  <Link
                    href={`/projects/${project.id}/curriculum`}
                    className="inline-block font-medium text-primary hover:underline"
                  >
                    + Tambah TP di Curriculum Hub
                  </Link>
                </div>
              ) : (
                objectives.map((tp) => (
                  <div
                    key={tp.id}
                    className="rounded-md border border-border bg-background/60 p-2.5 text-xs"
                  >
                    <p className="font-semibold text-primary">{tp.code}</p>
                    <p className="mt-1 leading-relaxed text-foreground">
                      {tp.description}
                    </p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
