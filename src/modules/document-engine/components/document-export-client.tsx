"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Download,
  FileDown,
  FileText,
  History,
  Loader2,
  Printer,
  RefreshCw,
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
import type { DocumentFormat } from "@/schemas/document";
import type {
  DocumentBlock,
  TeachingModuleDocument,
} from "@/services/document/document-structure";
import type { DocumentExportRecord } from "@/services/document/document.service";

interface DocumentExportClientProps {
  projectId: string;
  moduleId: string;
  initialPreview: TeachingModuleDocument;
  initialExports: DocumentExportRecord[];
  schoolLogoUrl: string | null;
}

function renderPreviewBlock(block: DocumentBlock, key: string) {
  switch (block.type) {
    case "heading":
      return block.level === 2 ? (
        <h3
          key={key}
          className="mt-4 text-base font-semibold text-foreground"
        >
          {block.text}
        </h3>
      ) : (
        <h4
          key={key}
          className="mt-3 text-sm font-semibold text-foreground/90"
        >
          {block.text}
        </h4>
      );
    case "paragraph":
      return (
        <p key={key} className="text-sm leading-relaxed text-foreground/90">
          {block.text}
        </p>
      );
    case "bullet_list":
      return (
        <ul
          key={key}
          className="list-disc space-y-1 pl-5 text-sm text-foreground/90"
        >
          {block.items.map((item, i) => (
            <li key={`${key}-${i}`}>{item}</li>
          ))}
        </ul>
      );
    case "numbered_list":
      return (
        <ol
          key={key}
          className="list-decimal space-y-1 pl-5 text-sm text-foreground/90"
        >
          {block.items.map((item, i) => (
            <li key={`${key}-${i}`}>{item}</li>
          ))}
        </ol>
      );
    case "code":
      return (
        <pre
          key={key}
          className="overflow-x-auto rounded-md border border-border bg-muted/60 p-3 font-mono text-xs text-foreground"
        >
          {block.text}
        </pre>
      );
    case "table":
      return (
        <div key={key} className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="bg-primary/5">
                {block.headers.map((h, i) => (
                  <th
                    key={`${key}-h-${i}`}
                    className="border border-border px-3 py-2 font-semibold text-primary"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, ri) => (
                <tr key={`${key}-r-${ri}`}>
                  {row.map((cell, ci) => (
                    <td
                      key={`${key}-c-${ri}-${ci}`}
                      className="border border-border px-3 py-2 align-top text-foreground/90"
                    >
                      {cell || "-"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}

export function DocumentExportClient({
  projectId,
  moduleId,
  initialPreview,
  initialExports,
  schoolLogoUrl,
}: DocumentExportClientProps) {
  const [preview, setPreview] =
    useState<TeachingModuleDocument>(initialPreview);
  const [exportsList, setExportsList] =
    useState<DocumentExportRecord[]>(initialExports);
  const [exportingFormat, setExportingFormat] = useState<DocumentFormat | null>(
    null
  );
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [refreshingPreview, setRefreshingPreview] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [latestDownloadUrl, setLatestDownloadUrl] = useState<string | null>(
    null
  );

  async function handleRefreshPreview() {
    setRefreshingPreview(true);
    setErrorMessage(null);
    try {
      const response = await fetch(`/api/modules/${moduleId}/preview`);
      const json = (await response.json()) as {
        success: boolean;
        data?: TeachingModuleDocument;
        error?: { message?: string };
      };
      if (!response.ok || !json.success || !json.data) {
        setErrorMessage(
          json.error?.message || "Gagal memuat ulang pratinjau dokumen."
        );
        return;
      }
      setPreview(json.data);
    } catch {
      setErrorMessage("Koneksi terputus saat memuat ulang pratinjau.");
    } finally {
      setRefreshingPreview(false);
    }
  }

  async function handleExport(format: DocumentFormat) {
    setExportingFormat(format);
    setErrorMessage(null);
    setSuccessMessage(null);
    setLatestDownloadUrl(null);

    try {
      const response = await fetch(`/api/modules/${moduleId}/export`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ format }),
      });

      const json = (await response.json()) as {
        success: boolean;
        data?: {
          export_id: string;
          status: DocumentExportRecord["status"];
          format: DocumentFormat;
          download_url: string;
          storage_path: string;
          created_at: string;
        };
        error?: { message?: string };
      };

      if (!response.ok || !json.success || !json.data) {
        setErrorMessage(
          json.error?.message || `Gagal mengekspor dokumen ${format.toUpperCase()}.`
        );
        return;
      }

      const exported = json.data;
      setExportsList((prev) => [
        {
          id: exported.export_id,
          export_id: exported.export_id,
          project_id: projectId,
          module_id: moduleId,
          format: exported.format,
          storage_path: exported.storage_path,
          status: exported.status,
          error_message: null,
          created_at: exported.created_at,
        },
        ...prev,
      ]);
      setLatestDownloadUrl(exported.download_url);
      setSuccessMessage(
        `Dokumen ${format.toUpperCase()} berhasil dibuat dan siap diunduh.`
      );
    } catch {
      setErrorMessage("Koneksi terputus saat proses ekspor dokumen.");
    } finally {
      setExportingFormat(null);
    }
  }

  async function handleRedownload(exportId: string) {
    setDownloadingId(exportId);
    setErrorMessage(null);
    try {
      const response = await fetch(`/api/exports/${exportId}/download`);
      const json = (await response.json()) as {
        success: boolean;
        data?: { download_url: string };
        error?: { message?: string };
      };
      if (!response.ok || !json.success || !json.data?.download_url) {
        setErrorMessage(
          json.error?.message || "Gagal membuat tautan unduhan baru."
        );
        return;
      }
      window.open(json.data.download_url, "_blank", "noopener,noreferrer");
    } catch {
      setErrorMessage("Koneksi terputus saat meminta tautan unduhan.");
    } finally {
      setDownloadingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <header className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/modules/${moduleId}`}
              className="inline-flex items-center gap-1 hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Kembali ke Module Builder
            </Link>
            <span>/</span>
            <span>{preview.metadata.project_name}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild size="sm" variant="outline">
              <Link href={`/modules/${moduleId}/audit`}>Audit Modul</Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href="/settings">Identitas Sekolah</Link>
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                Pratinjau & Ekspor Dokumen
              </h1>
              <Badge variant="default">v{preview.metadata.module_version}</Badge>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {preview.metadata.module_title} · {preview.metadata.education_level}{" "}
              Fase {preview.metadata.phase} Kelas {preview.metadata.grade}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleRefreshPreview}
              disabled={refreshingPreview}
            >
              <RefreshCw
                className={refreshingPreview ? "size-4 animate-spin" : "size-4"}
                aria-hidden="true"
              />
              <span>Segarkan Pratinjau</span>
            </Button>
            <Button
              type="button"
              onClick={() => handleExport("docx")}
              disabled={exportingFormat !== null}
            >
              {exportingFormat === "docx" ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <FileText className="size-4" aria-hidden="true" />
              )}
              <span>
                {exportingFormat === "docx" ? "Membuat DOCX..." : "Ekspor DOCX"}
              </span>
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => handleExport("pdf")}
              disabled={exportingFormat !== null}
            >
              {exportingFormat === "pdf" ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <FileDown className="size-4" aria-hidden="true" />
              )}
              <span>
                {exportingFormat === "pdf" ? "Membuat PDF..." : "Ekspor PDF"}
              </span>
            </Button>
          </div>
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
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/30 bg-primary/10 px-4 py-3 text-sm text-foreground"
        >
          <span>{successMessage}</span>
          {latestDownloadUrl ? (
            <Button asChild size="sm">
              <a
                href={latestDownloadUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Download className="size-3.5" aria-hidden="true" />
                Unduh Sekarang
              </a>
            </Button>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_290px]">
        {/* Pratinjau Kertas A4 */}
        <article className="rounded-xl border border-border bg-card p-6 shadow-xs sm:p-10">
          {/* Kop Sekolah */}
          <div className="border-b-2 border-primary pb-5 text-center">
            {schoolLogoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={schoolLogoUrl}
                alt="Logo sekolah"
                className="mx-auto mb-3 h-16 w-16 object-contain"
              />
            ) : null}
            {preview.school.school_name ? (
              <p className="text-base font-bold uppercase tracking-wide text-foreground">
                {preview.school.school_name}
              </p>
            ) : (
              <p className="text-xs italic text-muted-foreground">
                (Nama sekolah belum diisi — lengkapi di menu Pengaturan)
              </p>
            )}
            {preview.school.school_address ? (
              <p className="mt-1 text-xs text-muted-foreground">
                {preview.school.school_address}
              </p>
            ) : null}

            <h2 className="mt-4 text-xl font-bold text-primary">
              MODUL AJAR {preview.metadata.subject.toUpperCase()}
            </h2>
            <p className="mt-1 text-sm font-semibold text-foreground">
              {preview.metadata.module_title}
            </p>
          </div>

          {/* Ringkasan Identitas */}
          <div className="mt-6 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="bg-primary/5">
                  <th className="border border-border px-3 py-2 font-semibold text-primary">
                    Informasi
                  </th>
                  <th className="border border-border px-3 py-2 font-semibold text-primary">
                    Detail
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border border-border px-3 py-2 font-medium">
                    Proyek Pembelajaran
                  </td>
                  <td className="border border-border px-3 py-2">
                    {preview.metadata.project_name}
                  </td>
                </tr>
                <tr>
                  <td className="border border-border px-3 py-2 font-medium">
                    Jenjang / Fase / Kelas
                  </td>
                  <td className="border border-border px-3 py-2">
                    {preview.metadata.education_level} / Fase{" "}
                    {preview.metadata.phase} / Kelas {preview.metadata.grade}
                  </td>
                </tr>
                <tr>
                  <td className="border border-border px-3 py-2 font-medium">
                    Materi / Topik
                  </td>
                  <td className="border border-border px-3 py-2">
                    {preview.metadata.topic}
                  </td>
                </tr>
                <tr>
                  <td className="border border-border px-3 py-2 font-medium">
                    Alokasi Waktu
                  </td>
                  <td className="border border-border px-3 py-2">
                    {preview.metadata.allocation_minutes} menit
                  </td>
                </tr>
                <tr>
                  <td className="border border-border px-3 py-2 font-medium">
                    Model Pembelajaran
                  </td>
                  <td className="border border-border px-3 py-2">
                    {preview.metadata.learning_model}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Daftar TP */}
          {preview.objectives.length > 0 ? (
            <section className="mt-7 space-y-3">
              <h3 className="border-b border-primary pb-1 text-sm font-bold text-primary">
                Daftar Tujuan Pembelajaran (TP)
              </h3>
              <ul className="space-y-1.5 text-sm text-foreground/90">
                {preview.objectives.map((o) => (
                  <li key={o.code}>
                    <span className="font-semibold">{o.code}:</span>{" "}
                    {o.description}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {/* 12 Bagian Modul */}
          {preview.sections.map((sec, idx) => (
            <section key={sec.section_type} className="mt-7 space-y-2.5">
              <h3 className="border-b border-primary pb-1 text-sm font-bold text-primary">
                {idx + 1}. {sec.title}
              </h3>
              {sec.blocks.length === 0 ? (
                <p className="text-sm italic text-muted-foreground">
                  (Bagian ini belum diisi.)
                </p>
              ) : (
                sec.blocks.map((block, bi) =>
                  renderPreviewBlock(block, `${sec.section_type}-${bi}`)
                )
              )}
            </section>
          ))}

          {/* Aktivitas */}
          {preview.activities.length > 0 ? (
            <section className="mt-7 space-y-3">
              <h3 className="border-b border-primary pb-1 text-sm font-bold text-primary">
                Rincian Aktivitas Pembelajaran (Total{" "}
                {preview.total_activity_minutes} Menit)
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="bg-primary/5">
                      <th className="border border-border px-2 py-2">No</th>
                      <th className="border border-border px-2 py-2">Tahap</th>
                      <th className="border border-border px-2 py-2">
                        Aktivitas & Instruksi
                      </th>
                      <th className="border border-border px-2 py-2">Durasi</th>
                      <th className="border border-border px-2 py-2">TP</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.activities.map((a) => (
                      <tr key={a.sequence_number}>
                        <td className="border border-border px-2 py-2">
                          {a.sequence_number}
                        </td>
                        <td className="border border-border px-2 py-2">
                          {a.stage_label}
                        </td>
                        <td className="border border-border px-2 py-2">
                          <p className="font-medium text-foreground">
                            {a.title}
                          </p>
                          <p className="text-muted-foreground">
                            {a.instructions}
                          </p>
                        </td>
                        <td className="border border-border px-2 py-2">
                          {a.duration_minutes} mnt
                        </td>
                        <td className="border border-border px-2 py-2">
                          {a.tp_codes.join(", ") || "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}

          {/* Lampiran Asesmen */}
          {preview.assessments.length > 0 ? (
            <section className="mt-7 space-y-4">
              <h3 className="border-b border-primary pb-1 text-sm font-bold text-primary">
                Lampiran Instrumen Asesmen & Rubrik
              </h3>
              {preview.assessments.map((asm, ai) => (
                <div key={`${asm.title}-${ai}`} className="space-y-2">
                  <p className="text-sm font-semibold text-foreground">
                    {asm.title} ({asm.assessment_type_label} · Total Skor:{" "}
                    {asm.total_score})
                  </p>
                  {asm.questions.length > 0 ? (
                    <ol className="list-decimal space-y-1.5 pl-5 text-xs text-foreground/90">
                      {asm.questions.map((q) => (
                        <li key={q.sequence_number}>
                          <span className="font-medium">{q.question}</span>{" "}
                          <span className="text-muted-foreground">
                            [{q.question_type_label}, {q.score} poin
                            {q.tp_codes.length > 0
                              ? `, ${q.tp_codes.join(", ")}`
                              : ""}
                            ]
                          </span>
                        </li>
                      ))}
                    </ol>
                  ) : null}
                </div>
              ))}
            </section>
          ) : null}

          {/* Pengesahan */}
          <section className="mt-10 border-t border-border pt-6">
            <div className="grid grid-cols-2 gap-6 text-center text-xs">
              <div>
                <p className="text-muted-foreground">
                  Mengetahui, Kepala Sekolah
                </p>
                <p className="mt-12 font-semibold text-foreground">
                  {preview.school.principal_name || "______________________"}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Guru Mata Pelajaran</p>
                <p className="mt-12 font-semibold text-foreground">
                  {preview.school.teacher_name || "______________________"}
                </p>
                {preview.school.teacher_nip ? (
                  <p className="text-muted-foreground">
                    NIP/NUPTK: {preview.school.teacher_nip}
                  </p>
                ) : null}
              </div>
            </div>
          </section>
        </article>

        {/* Sidebar Riwayat Ekspor */}
        <aside className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Printer className="size-4 text-primary" aria-hidden="true" />
                Format & Kualitas
              </CardTitle>
              <CardDescription className="text-xs">
                DOCX dapat diedit kembali di Word/Google Docs. PDF menjaga tata
                letak cetak A4 beserta header, footer, dan nomor halaman.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-sm">
                <History className="size-4 text-primary" aria-hidden="true" />
                Riwayat Ekspor ({exportsList.length})
              </CardTitle>
              <CardDescription className="text-xs">
                File disimpan privat. Tautan unduhan dibuat ulang sementara (5
                menit) saat Anda mengunduh.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {exportsList.length === 0 ? (
                <p className="py-4 text-center text-xs text-muted-foreground">
                  Belum ada file ekspor untuk modul ini.
                </p>
              ) : (
                exportsList.map((exp) => (
                  <div
                    key={exp.id}
                    className="rounded-lg border border-border p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="outline" className="uppercase">
                        {exp.format}
                      </Badge>
                      <Badge
                        variant={
                          exp.status === "completed"
                            ? "secondary"
                            : exp.status === "failed"
                              ? "destructive"
                              : "muted"
                        }
                      >
                        {exp.status === "completed"
                          ? "Siap"
                          : exp.status === "failed"
                            ? "Gagal"
                            : "Proses"}
                      </Badge>
                    </div>
                    <p className="mt-1.5 text-muted-foreground">
                      {new Date(exp.created_at).toLocaleString("id-ID")}
                    </p>
                    {exp.error_message ? (
                      <p className="mt-1 text-[11px] text-destructive">
                        {exp.error_message}
                      </p>
                    ) : null}
                    {exp.status === "completed" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="mt-2.5 w-full"
                        disabled={downloadingId === exp.id}
                        onClick={() => handleRedownload(exp.id)}
                      >
                        {downloadingId === exp.id ? (
                          <Loader2
                            className="size-3.5 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <Download className="size-3.5" aria-hidden="true" />
                        )}
                        <span>Unduh</span>
                      </Button>
                    ) : null}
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
