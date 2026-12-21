"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  History,
  Info,
  Loader2,
  Play,
  RotateCcw,
  ShieldCheck,
  XCircle,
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
  FINDING_CATEGORY_LABELS,
  FINDING_SEVERITY_LABELS,
  FINDING_STATUS_LABELS,
  type AuditFinding,
  type FindingSeverity,
  type FindingStatus,
} from "@/schemas/audit";
import type { AuditRecord } from "@/services/audits/audit.service";
import type { ModuleWithSections } from "@/services/modules/module.service";
import type { ProjectRecord } from "@/services/projects/project.service";
import { cn } from "@/lib/utils";

interface ModuleAuditorClientProps {
  project: ProjectRecord;
  moduleData: ModuleWithSections;
  initialAudits: AuditRecord[];
}

type SeverityFilter = "all" | FindingSeverity;
type StatusFilter = "all" | FindingStatus;

function resolveTargetLink(
  finding: AuditFinding,
  projectId: string,
  moduleId: string
): { href: string; label: string } {
  switch (finding.component) {
    case "project":
    case "learning_objective":
      return {
        href: `/projects/${projectId}/curriculum`,
        label: "Tinjau Curriculum Hub",
      };
    case "activity":
      return {
        href: `/modules/${moduleId}/activities`,
        label: "Tinjau Learning Designer",
      };
    case "assessment":
      return {
        href: `/modules/${moduleId}/assessments`,
        label: "Tinjau Assessment Lab",
      };
    case "module":
    case "module_section":
    default:
      return {
        href: `/modules/${moduleId}`,
        label: "Tinjau Module Builder",
      };
  }
}

export function ModuleAuditorClient({
  project,
  moduleData,
  initialAudits,
}: ModuleAuditorClientProps) {
  const [audits, setAudits] = useState<AuditRecord[]>(initialAudits);
  const [selectedAuditId, setSelectedAuditId] = useState<string | null>(
    initialAudits[0]?.id ?? null
  );
  const [running, setRunning] = useState(false);
  const [updatingKey, setUpdatingKey] = useState<string | null>(null);
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const activeAudit = useMemo(
    () =>
      audits.find((a) => a.id === selectedAuditId) ?? audits[0] ?? null,
    [audits, selectedAuditId]
  );

  const stats = useMemo(() => {
    const findings = activeAudit?.findings ?? [];
    let errorCount = 0;
    let warningCount = 0;
    let infoCount = 0;
    let resolvedCount = 0;
    let openCount = 0;

    for (const f of findings) {
      if (f.severity === "error") errorCount += 1;
      else if (f.severity === "warning") warningCount += 1;
      else infoCount += 1;

      if (f.status === "resolved") resolvedCount += 1;
      if (f.status === "open") openCount += 1;
    }

    return {
      total: findings.length,
      errorCount,
      warningCount,
      infoCount,
      resolvedCount,
      openCount,
    };
  }, [activeAudit]);

  const indexedFindings = useMemo(() => {
    if (!activeAudit) return [];
    return activeAudit.findings
      .map((finding, index) => ({ finding, index }))
      .filter(({ finding }) => {
        if (severityFilter !== "all" && finding.severity !== severityFilter) {
          return false;
        }
        if (statusFilter !== "all" && finding.status !== statusFilter) {
          return false;
        }
        return true;
      });
  }, [activeAudit, severityFilter, statusFilter]);

  async function handleRunAudit() {
    setRunning(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const response = await fetch(`/api/modules/${moduleData.id}/audit`, {
        method: "POST",
      });
      const json = (await response.json()) as {
        success: boolean;
        data?: AuditRecord;
        error?: { message?: string };
      };

      if (!response.ok || !json.success || !json.data) {
        setErrorMessage(
          json.error?.message || "Gagal menjalankan audit modul ajar."
        );
        return;
      }

      const newAudit = json.data;
      setAudits((prev) => [newAudit, ...prev]);
      setSelectedAuditId(newAudit.id);
      setSeverityFilter("all");
      setStatusFilter("all");
      setSuccessMessage(
        newAudit.findings.length === 0
          ? "Audit selesai tanpa temuan. Modul siap ditinjau untuk ekspor."
          : `Audit selesai dengan ${newAudit.findings.length} temuan.`
      );
    } catch {
      setErrorMessage("Koneksi terputus saat menjalankan audit. Coba lagi.");
    } finally {
      setRunning(false);
    }
  }

  async function handleUpdateFindingStatus(
    auditId: string,
    index: number,
    nextStatus: FindingStatus
  ) {
    const key = `${auditId}:${index}`;
    setUpdatingKey(key);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const response = await fetch(
        `/api/audits/${auditId}/findings/${index}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      const json = (await response.json()) as {
        success: boolean;
        data?: { audit: AuditRecord };
        error?: { message?: string };
      };

      if (!response.ok || !json.success || !json.data) {
        setErrorMessage(
          json.error?.message || "Gagal memperbarui status temuan."
        );
        return;
      }

      const updatedAudit = json.data.audit;
      setAudits((prev) =>
        prev.map((a) => (a.id === updatedAudit.id ? updatedAudit : a))
      );
    } catch {
      setErrorMessage("Koneksi terputus saat menyimpan status temuan.");
    } finally {
      setUpdatingKey(null);
    }
  }

  return (
    <div className="space-y-6">
      <header className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/modules/${moduleData.id}`}
              className="inline-flex items-center gap-1 hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Kembali ke Module Builder
            </Link>
            <span>/</span>
            <span>{project.name}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild size="sm" variant="outline">
              <Link href={`/modules/${moduleData.id}/activities`}>
                Learning Designer
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href={`/modules/${moduleData.id}/assessments`}>
                Assessment Lab
              </Link>
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                Module Auditor
              </h1>
              <Badge variant="default">Rule-Based (RULE-001..007)</Badge>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Modul: <span className="font-medium text-foreground">{moduleData.title}</span>{" "}
              · {project.education_level} Fase {project.phase} Kelas {project.grade} · Alokasi{" "}
              {project.allocation_minutes} menit
            </p>
          </div>

          <Button onClick={handleRunAudit} disabled={running}>
            {running ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Play className="size-4" aria-hidden="true" />
            )}
            <span>{running ? "Menjalankan Audit..." : "Jalankan Audit"}</span>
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

      {successMessage ? (
        <div
          role="status"
          className="rounded-lg border border-primary/30 bg-primary/10 px-4 py-3 text-sm text-primary"
        >
          {successMessage}
        </div>
      ) : null}

      {!activeAudit ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <ShieldCheck className="mb-3 size-10 text-primary" aria-hidden="true" />
            <h2 className="text-base font-semibold text-foreground">
              Belum ada hasil audit untuk modul ini
            </h2>
            <p className="mt-1 max-w-lg text-sm text-muted-foreground">
              Jalankan audit untuk memeriksa kelengkapan identitas modul,
              Tujuan Pembelajaran, keselarasan TP dengan aktivitas dan asesmen,
              alokasi waktu, kelengkapan instrumen, serta kejelasan instruksi.
            </p>
            <Button onClick={handleRunAudit} disabled={running} className="mt-5">
              {running ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Play className="size-4" aria-hidden="true" />
              )}
              <span>{running ? "Memeriksa..." : "Jalankan Audit Pertama"}</span>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
          <div className="space-y-5">
            {/* Ringkasan & Statistik */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-base">Ringkasan Hasil Audit</CardTitle>
                  <span className="text-xs text-muted-foreground">
                    Diperiksa pada{" "}
                    {new Date(activeAudit.created_at).toLocaleString("id-ID")}
                  </span>
                </div>
                <CardDescription className="text-foreground/90">
                  {activeAudit.summary}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-lg border border-destructive/25 bg-destructive/5 p-3">
                    <p className="text-xs font-medium text-destructive">Error</p>
                    <p className="mt-1 text-2xl font-semibold text-foreground">
                      {stats.errorCount}
                    </p>
                  </div>
                  <div className="rounded-lg border border-amber-500/25 bg-amber-500/5 p-3">
                    <p className="text-xs font-medium text-amber-700">Peringatan</p>
                    <p className="mt-1 text-2xl font-semibold text-foreground">
                      {stats.warningCount}
                    </p>
                  </div>
                  <div className="rounded-lg border border-blue-500/25 bg-blue-500/5 p-3">
                    <p className="text-xs font-medium text-blue-700">Info</p>
                    <p className="mt-1 text-2xl font-semibold text-foreground">
                      {stats.infoCount}
                    </p>
                  </div>
                  <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-3">
                    <p className="text-xs font-medium text-emerald-700">
                      Terselesaikan
                    </p>
                    <p className="mt-1 text-2xl font-semibold text-foreground">
                      {stats.resolvedCount}/{stats.total}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Filter Temuan */}
            {activeAudit.findings.length > 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(["all", "error", "warning", "info"] as const).map((sev) => (
                    <Button
                      key={sev}
                      type="button"
                      size="sm"
                      variant={severityFilter === sev ? "default" : "outline"}
                      onClick={() => setSeverityFilter(sev)}
                    >
                      {sev === "all"
                        ? `Semua (${stats.total})`
                        : FINDING_SEVERITY_LABELS[sev]}
                    </Button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(["all", "open", "resolved", "dismissed"] as const).map(
                    (st) => (
                      <Button
                        key={st}
                        type="button"
                        size="sm"
                        variant={statusFilter === st ? "secondary" : "ghost"}
                        onClick={() => setStatusFilter(st)}
                      >
                        {st === "all" ? "Semua Status" : FINDING_STATUS_LABELS[st]}
                      </Button>
                    )
                  )}
                </div>
              </div>
            ) : null}

            {/* Daftar Temuan */}
            {activeAudit.findings.length === 0 ? (
              <Card className="border-emerald-500/30 bg-emerald-500/5">
                <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                  <CheckCircle2
                    className="mb-3 size-10 text-emerald-600"
                    aria-hidden="true"
                  />
                  <h2 className="text-base font-semibold text-foreground">
                    Semua 7 Aturan Dasar Terpenuhi
                  </h2>
                  <p className="mt-1 max-w-md text-sm text-muted-foreground">
                    Identitas modul, TP, pemetaan aktivitas, pemetaan asesmen,
                    alokasi waktu, instrumen penilaian, dan kejelasan instruksi
                    sudah konsisten.
                  </p>
                </CardContent>
              </Card>
            ) : indexedFindings.length === 0 ? (
              <Card>
                <CardContent className="py-10 text-center text-sm text-muted-foreground">
                  Tidak ada temuan yang cocok dengan filter saat ini.
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {indexedFindings.map(({ finding, index }) => {
                  const target = resolveTargetLink(
                    finding,
                    project.id,
                    moduleData.id
                  );
                  const isUpdating = updatingKey === `${activeAudit.id}:${index}`;
                  const isClosed = finding.status !== "open";

                  return (
                    <Card
                      key={`${activeAudit.id}-${index}`}
                      className={cn(
                        "transition-opacity",
                        isClosed && "bg-muted/30 opacity-80"
                      )}
                    >
                      <CardContent className="space-y-3 p-4">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            {finding.severity === "error" ? (
                              <AlertCircle
                                className="size-4 shrink-0 text-destructive"
                                aria-hidden="true"
                              />
                            ) : finding.severity === "warning" ? (
                              <AlertTriangle
                                className="size-4 shrink-0 text-amber-600"
                                aria-hidden="true"
                              />
                            ) : (
                              <Info
                                className="size-4 shrink-0 text-blue-600"
                                aria-hidden="true"
                              />
                            )}
                            <Badge
                              variant={
                                finding.severity === "error"
                                  ? "destructive"
                                  : finding.severity === "warning"
                                    ? "accent"
                                    : "secondary"
                              }
                            >
                              {FINDING_SEVERITY_LABELS[finding.severity]}
                            </Badge>
                            <Badge variant="outline">{finding.rule_id}</Badge>
                            <Badge variant="muted">
                              {FINDING_CATEGORY_LABELS[finding.category]}
                            </Badge>
                          </div>

                          <Badge
                            variant={
                              finding.status === "resolved"
                                ? "secondary"
                                : finding.status === "dismissed"
                                  ? "muted"
                                  : "default"
                            }
                          >
                            {FINDING_STATUS_LABELS[finding.status]}
                          </Badge>
                        </div>

                        <div className="space-y-1.5">
                          <p className="text-sm font-medium text-foreground">
                            {finding.message}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            <span className="font-medium text-foreground/80">
                              Rekomendasi:
                            </span>{" "}
                            {finding.recommendation}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                          <Button asChild size="sm" variant="outline">
                            <Link href={target.href}>
                              <ExternalLink
                                className="size-3.5"
                                aria-hidden="true"
                              />
                              <span>{target.label}</span>
                            </Link>
                          </Button>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {finding.status !== "resolved" ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                disabled={isUpdating}
                                onClick={() =>
                                  handleUpdateFindingStatus(
                                    activeAudit.id,
                                    index,
                                    "resolved"
                                  )
                                }
                              >
                                {isUpdating ? (
                                  <Loader2
                                    className="size-3.5 animate-spin"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <CheckCircle2
                                    className="size-3.5"
                                    aria-hidden="true"
                                  />
                                )}
                                <span>Tandai Selesai</span>
                              </Button>
                            ) : null}

                            {finding.status !== "dismissed" ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                disabled={isUpdating}
                                onClick={() =>
                                  handleUpdateFindingStatus(
                                    activeAudit.id,
                                    index,
                                    "dismissed"
                                  )
                                }
                              >
                                <XCircle
                                  className="size-3.5"
                                  aria-hidden="true"
                                />
                                <span>Abaikan</span>
                              </Button>
                            ) : null}

                            {finding.status !== "open" ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={isUpdating}
                                onClick={() =>
                                  handleUpdateFindingStatus(
                                    activeAudit.id,
                                    index,
                                    "open"
                                  )
                                }
                              >
                                <RotateCcw
                                  className="size-3.5"
                                  aria-hidden="true"
                                />
                                <span>Buka Kembali</span>
                              </Button>
                            ) : null}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>

          {/* Sidebar Riwayat Audit */}
          <aside className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <History className="size-4 text-primary" aria-hidden="true" />
                  Riwayat Audit ({audits.length})
                </CardTitle>
                <CardDescription className="text-xs">
                  Pilih snapshot audit untuk membandingkan kemajuan perbaikan.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {audits.map((audit, idx) => {
                  const isSelected = audit.id === activeAudit.id;
                  const openItems = audit.findings.filter(
                    (f) => f.status === "open"
                  ).length;
                  return (
                    <button
                      key={audit.id}
                      type="button"
                      onClick={() => setSelectedAuditId(audit.id)}
                      className={cn(
                        "w-full rounded-lg border p-3 text-left text-xs transition-colors",
                        isSelected
                          ? "border-primary bg-primary/5"
                          : "border-border hover:bg-muted/50"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-foreground">
                          {idx === 0 ? "Audit Terbaru" : `Audit #${audits.length - idx}`}
                        </span>
                        <Badge
                          variant={
                            audit.findings.length === 0 ? "secondary" : "muted"
                          }
                          className="text-[10px]"
                        >
                          {audit.findings.length} temuan
                        </Badge>
                      </div>
                      <p className="mt-1 text-muted-foreground">
                        {new Date(audit.created_at).toLocaleString("id-ID")}
                      </p>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {openItems} masih terbuka
                      </p>
                    </button>
                  );
                })}
              </CardContent>
            </Card>
          </aside>
        </div>
      )}
    </div>
  );
}
