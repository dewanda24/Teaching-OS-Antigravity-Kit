"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Check,
  History,
  Loader2,
  RefreshCw,
  Sparkles,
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  extractTiptapPlainText,
  type SectionContent,
  type SectionType,
} from "@/schemas/module";
import type {
  AIGenerationRecord,
  GenerateDraftResult,
} from "@/services/ai/generators/generation.service";

interface AIAssistantPanelProps {
  projectId: string;
  moduleId: string;
  activeSectionType: SectionType;
  activeSectionTitle: string;
  initialHistory: AIGenerationRecord[];
  onDraftApproved: (info: { snapshotCreated: boolean }) => Promise<void>;
}

const APPROVAL_BADGE_LABELS: Record<
  AIGenerationRecord["approval_status"],
  string
> = {
  pending: "Draft",
  approved: "Disetujui",
  edited: "Diedit & Disetujui",
  rejected: "Ditolak",
};

function renderDraftPreviewText(content: unknown): string {
  if (!content || typeof content !== "object") return "";
  const typed = content as SectionContent;
  if (typed.format === "tiptap") {
    return extractTiptapPlainText(typed.doc);
  }
  return JSON.stringify(typed.data, null, 2);
}

export function AIAssistantPanel({
  projectId,
  moduleId,
  activeSectionType,
  activeSectionTitle,
  initialHistory,
  onDraftApproved,
}: AIAssistantPanelProps) {
  const [activeTab, setActiveTab] = useState<"generate" | "history">(
    "generate"
  );
  const [instruction, setInstruction] = useState("");
  const [generating, setGenerating] = useState(false);
  const [acting, setActing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [pendingDraft, setPendingDraft] = useState<GenerateDraftResult | null>(
    null
  );
  const [editingDraftText, setEditingDraftText] = useState<string | null>(null);
  const [history, setHistory] = useState<AIGenerationRecord[]>(initialHistory);

  async function refreshHistory() {
    try {
      const res = await fetch(`/api/projects/${projectId}/ai-generations?limit=15`);
      const json = (await res.json()) as {
        success: boolean;
        data?: AIGenerationRecord[];
      };
      if (res.ok && json.success && json.data) {
        setHistory(json.data);
      }
    } catch {
      // Abaikan kegagalan refresh riwayat sekunder
    }
  }

  async function handleGenerate() {
    setGenerating(true);
    setErrorMessage(null);
    setStatusMessage(null);
    setEditingDraftText(null);

    try {
      const res = await fetch("/api/ai/generate-module", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_id: projectId,
          module_id: moduleId,
          generation_type: "module_section",
          section_type: activeSectionType,
          context: instruction.trim() || undefined,
        }),
      });

      const json = (await res.json()) as {
        success: boolean;
        data?: GenerateDraftResult;
        error?: { message?: string };
      };

      if (!res.ok || !json.success || !json.data) {
        setErrorMessage(
          json.error?.message ||
            "Gagal menghasilkan draft AI. Konten modul Anda tidak berubah — Anda tetap dapat menyunting secara manual."
        );
        void refreshHistory();
        return;
      }

      setPendingDraft(json.data);
      void refreshHistory();
    } catch {
      setErrorMessage(
        "Koneksi terputus saat menghubungi layanan AI. Periksa internet Anda lalu coba kembali."
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleApprove(useEditedText: boolean) {
    if (!pendingDraft) return;
    setActing(true);
    setErrorMessage(null);
    setStatusMessage(null);

    let editedContent: unknown = undefined;
    if (useEditedText && editingDraftText !== null) {
      const original = pendingDraft.content as SectionContent;
      if (original.format === "tiptap") {
        const paragraphs = editingDraftText
          .split(/\n{2,}/)
          .map((p) => p.trim())
          .filter(Boolean)
          .map((text) => ({
            type: "paragraph",
            content: [{ type: "text", text }],
          }));
        editedContent = {
          format: "tiptap",
          doc: {
            type: "doc",
            content: paragraphs.length > 0 ? paragraphs : [{ type: "paragraph" }],
          },
        };
      } else {
        try {
          editedContent = {
            format: "structured",
            data: JSON.parse(editingDraftText),
          };
        } catch {
          setErrorMessage(
            "Format JSON suntingan belum valid. Periksa tanda kutip/kurung lalu coba simpan lagi."
          );
          setActing(false);
          return;
        }
      }
    }

    try {
      const res = await fetch(
        `/api/ai/generations/${pendingDraft.generation_id}/approve`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            editedContent !== undefined ? { edited_content: editedContent } : {}
          ),
        }
      );

      const json = (await res.json()) as {
        success: boolean;
        data?: { snapshot_created?: boolean };
        error?: { message?: string };
      };

      if (!res.ok || !json.success) {
        setErrorMessage(
          json.error?.message || "Gagal menerapkan draft AI ke bagian modul."
        );
        return;
      }

      const snapshotCreated = Boolean(json.data?.snapshot_created);
      setPendingDraft(null);
      setEditingDraftText(null);
      setStatusMessage(
        snapshotCreated
          ? "Draft AI diterapkan (auto-snapshot versi sebelumnya telah disimpan)."
          : "Draft AI berhasil diterapkan ke bagian modul."
      );
      await onDraftApproved({ snapshotCreated });
      void refreshHistory();
    } catch {
      setErrorMessage("Gagal menghubungi server saat menyetujui draft AI.");
    } finally {
      setActing(false);
    }
  }

  async function handleReject() {
    if (!pendingDraft) return;
    setActing(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const res = await fetch(
        `/api/ai/generations/${pendingDraft.generation_id}/reject`,
        { method: "POST" }
      );
      const json = (await res.json()) as {
        success: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !json.success) {
        setErrorMessage(json.error?.message || "Gagal menolak draft AI.");
        return;
      }
      setPendingDraft(null);
      setEditingDraftText(null);
      setStatusMessage("Draft AI ditolak. Konten modul Anda tidak berubah.");
      void refreshHistory();
    } catch {
      setErrorMessage("Gagal menghubungi server saat menolak draft AI.");
    } finally {
      setActing(false);
    }
  }

  return (
    <Card className="border-accent/30">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-1.5 text-sm">
            <Sparkles className="size-4 text-accent" />
            AI Assistant
          </CardTitle>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              size="sm"
              variant={activeTab === "generate" ? "secondary" : "ghost"}
              className="h-7 px-2 text-xs"
              onClick={() => setActiveTab("generate")}
            >
              Generate
            </Button>
            <Button
              type="button"
              size="sm"
              variant={activeTab === "history" ? "secondary" : "ghost"}
              className="h-7 px-2 text-xs"
              onClick={() => setActiveTab("history")}
            >
              <History className="size-3" />
              Riwayat ({history.length})
            </Button>
          </div>
        </div>
        <CardDescription className="text-xs">
          Hasil AI selalu berupa <strong>draft</strong> dan tidak mengubah modul
          sampai Anda menyetujuinya.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-3 text-xs">
        {errorMessage ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-2.5 text-destructive"
          >
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        ) : null}

        {statusMessage ? (
          <div
            role="status"
            className="rounded-md border border-primary/30 bg-primary/10 p-2.5 text-foreground"
          >
            {statusMessage}
          </div>
        ) : null}

        {activeTab === "generate" ? (
          <div className="space-y-3">
            <div className="rounded-md border border-border bg-muted/40 px-3 py-2">
              <p className="text-[11px] text-muted-foreground">Bagian target:</p>
              <p className="font-semibold text-foreground">
                {activeSectionTitle}
              </p>
            </div>

            <div className="space-y-1">
              <Label htmlFor="ai_extra_ctx" className="text-xs">
                Instruksi Tambahan (Opsional)
              </Label>
              <Textarea
                id="ai_extra_ctx"
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                placeholder="Mis. gunakan contoh studi kasus kantin sekolah dan mode unplugged tanpa komputer..."
                className="min-h-18 text-xs"
              />
            </div>

            <Button
              type="button"
              variant="accent"
              size="sm"
              className="w-full"
              disabled={generating || acting}
              onClick={handleGenerate}
            >
              {generating ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  Menyusun draft AI...
                </>
              ) : pendingDraft ? (
                <>
                  <RefreshCw className="size-3.5" />
                  Generate Ulang Bagian Ini
                </>
              ) : (
                <>
                  <Sparkles className="size-3.5" />
                  Generate Draft Bagian Ini
                </>
              )}
            </Button>

            {pendingDraft ? (
              <div className="space-y-3 rounded-lg border border-primary/30 bg-primary/5 p-3">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <Badge variant="default">Pratinjau Draft AI</Badge>
                  <span className="text-[10px] text-muted-foreground">
                    {pendingDraft.model} · {pendingDraft.prompt_version}
                  </span>
                </div>

                {pendingDraft.warnings.length > 0 ? (
                  <div className="rounded-md border border-amber-500/30 bg-amber-500/10 p-2 text-[11px] text-foreground">
                    <p className="font-semibold">Catatan Validator:</p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4">
                      {pendingDraft.warnings.map((w, idx) => (
                        <li key={idx}>{w}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {editingDraftText !== null ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="edit_draft_area" className="text-[11px]">
                      Sunting Draft Sebelum Disetujui
                    </Label>
                    <Textarea
                      id="edit_draft_area"
                      value={editingDraftText}
                      onChange={(e) => setEditingDraftText(e.target.value)}
                      className="min-h-36 font-mono text-[11px]"
                    />
                  </div>
                ) : (
                  <pre className="max-h-48 overflow-y-auto whitespace-pre-wrap rounded-md border border-border bg-card p-2.5 font-sans text-xs leading-relaxed text-foreground">
                    {renderDraftPreviewText(pendingDraft.content)}
                  </pre>
                )}

                {pendingDraft.rationale ? (
                  <div className="space-y-1 rounded-md bg-card/80 p-2 text-[11px]">
                    <p className="font-semibold text-foreground">
                      Alasan Pedagogis:
                    </p>
                    <p className="text-muted-foreground">
                      {pendingDraft.rationale}
                    </p>
                  </div>
                ) : null}

                {pendingDraft.assumptions.length > 0 ? (
                  <div className="space-y-1 text-[11px] text-muted-foreground">
                    <p className="font-semibold text-foreground">Asumsi:</p>
                    <ul className="list-disc space-y-0.5 pl-4">
                      {pendingDraft.assumptions.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {editingDraftText !== null ? (
                    <Button
                      type="button"
                      size="sm"
                      className="h-8 flex-1 text-xs"
                      disabled={acting}
                      onClick={() => void handleApprove(true)}
                    >
                      <Check className="size-3.5" />
                      Simpan &amp; Terapkan
                    </Button>
                  ) : (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        className="h-8 flex-1 text-xs"
                        disabled={acting}
                        onClick={() => void handleApprove(false)}
                      >
                        <Check className="size-3.5" />
                        Setujui
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs"
                        disabled={acting}
                        onClick={() =>
                          setEditingDraftText(
                            renderDraftPreviewText(pendingDraft.content)
                          )
                        }
                      >
                        Edit
                      </Button>
                    </>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-8 text-xs text-destructive hover:text-destructive"
                    disabled={acting}
                    onClick={() => void handleReject()}
                  >
                    <X className="size-3.5" />
                    Tolak
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="max-h-80 space-y-2 overflow-y-auto">
            {history.length === 0 ? (
              <p className="py-6 text-center text-muted-foreground">
                Belum ada riwayat generasi AI pada proyek ini.
              </p>
            ) : (
              history.map((item) => (
                <div
                  key={item.id}
                  className="rounded-md border border-border bg-background/60 p-2.5"
                >
                  <div className="flex items-center justify-between gap-1">
                    <Badge
                      variant={
                        item.validation_status === "valid"
                          ? item.approval_status === "approved" ||
                            item.approval_status === "edited"
                            ? "secondary"
                            : item.approval_status === "rejected"
                              ? "muted"
                              : "default"
                          : "destructive"
                      }
                      className="text-[10px]"
                    >
                      {item.validation_status === "valid"
                        ? APPROVAL_BADGE_LABELS[item.approval_status]
                        : `Gagal (${item.validation_status})`}
                    </Badge>
                    <span className="text-[10px] text-muted-foreground">
                      {new Date(item.created_at).toLocaleTimeString("id-ID", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <p className="mt-1 font-medium text-foreground">
                    {item.generation_type} · {item.prompt_version}
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    {item.provider} / {item.model}
                  </p>
                  {item.error_message ? (
                    <p className="mt-1 text-[10px] text-destructive">
                      {item.error_message}
                    </p>
                  ) : null}
                </div>
              ))
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
