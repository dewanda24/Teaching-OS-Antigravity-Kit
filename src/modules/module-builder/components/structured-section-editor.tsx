"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  GRADUATE_PROFILE_DIMENSIONS,
  type GeneralInformationContent,
  type GraduateProfileDimension,
  type ProfileDimensionsContent,
  type ReferenceItem,
  type ReferencesContent,
  type SectionContent,
  type SectionType,
  type TriggerQuestionsContent,
} from "@/schemas/module";
import type { CurriculumReferenceRecord } from "@/services/curriculum/curriculum.service";

interface StructuredSectionEditorProps {
  sectionType: SectionType;
  value: SectionContent;
  curriculumReferences?: CurriculumReferenceRecord[];
  onChange: (next: SectionContent) => void;
}

export function StructuredSectionEditor({
  sectionType,
  value,
  curriculumReferences = [],
  onChange,
}: StructuredSectionEditorProps) {
  const [newQuestion, setNewQuestion] = useState("");
  const [refTitle, setRefTitle] = useState("");
  const [refSource, setRefSource] = useState("");
  const [refUrl, setRefUrl] = useState("");
  const [refPage, setRefPage] = useState("");

  if (sectionType === "general_information") {
    const content = value as GeneralInformationContent;
    const data = content.data;

    const updateField = <K extends keyof GeneralInformationContent["data"]>(
      key: K,
      fieldValue: GeneralInformationContent["data"][K]
    ) => {
      onChange({
        format: "structured",
        data: { ...data, [key]: fieldValue },
      });
    };

    return (
      <div className="grid gap-4 rounded-lg border border-border bg-card p-5 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="gi_author">Nama Penyusun</Label>
          <Input
            id="gi_author"
            value={data.author_name}
            onChange={(e) => updateField("author_name", e.target.value)}
            placeholder="Nama guru penyusun"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="gi_school">Satuan Pendidikan</Label>
          <Input
            id="gi_school"
            value={data.school_name}
            onChange={(e) => updateField("school_name", e.target.value)}
            placeholder="Nama sekolah"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="gi_year">Tahun Ajaran</Label>
          <Input
            id="gi_year"
            value={data.academic_year}
            onChange={(e) => updateField("academic_year", e.target.value)}
            placeholder="Contoh: 2026/2027"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="gi_subject">Mata Pelajaran</Label>
          <Input
            id="gi_subject"
            value={data.subject}
            onChange={(e) => updateField("subject", e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="gi_level">Jenjang</Label>
          <Input
            id="gi_level"
            value={data.education_level}
            onChange={(e) => updateField("education_level", e.target.value)}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="gi_phase">Fase</Label>
            <Input
              id="gi_phase"
              value={data.phase}
              onChange={(e) => updateField("phase", e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="gi_grade">Kelas</Label>
            <Input
              id="gi_grade"
              value={data.grade}
              onChange={(e) => updateField("grade", e.target.value)}
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="gi_topic">Materi / Topik</Label>
          <Input
            id="gi_topic"
            value={data.topic}
            onChange={(e) => updateField("topic", e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="gi_alloc">Alokasi Waktu (menit)</Label>
          <Input
            id="gi_alloc"
            type="number"
            min={0}
            max={10000}
            value={data.allocation_minutes}
            onChange={(e) =>
              updateField("allocation_minutes", Number(e.target.value) || 0)
            }
          />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="gi_model">Model Pembelajaran</Label>
          <Input
            id="gi_model"
            value={data.learning_model}
            onChange={(e) => updateField("learning_model", e.target.value)}
            placeholder="Contoh: Problem Based Learning / Pembelajaran Mendalam"
          />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="gi_facilities">Sarana &amp; Prasarana</Label>
          <Textarea
            id="gi_facilities"
            value={data.facilities}
            onChange={(e) => updateField("facilities", e.target.value)}
            placeholder="Perangkat, media, atau skenario unplugged"
          />
        </div>
      </div>
    );
  }

  if (sectionType === "profile_dimensions") {
    const content = value as ProfileDimensionsContent;
    const selectedSet = new Set(content.data.dimensions);

    const toggleDimension = (dimension: GraduateProfileDimension) => {
      const nextDimensions = selectedSet.has(dimension)
        ? content.data.dimensions.filter((d) => d !== dimension)
        : [...content.data.dimensions, dimension];
      onChange({
        format: "structured",
        data: { ...content.data, dimensions: nextDimensions },
      });
    };

    return (
      <div className="space-y-5 rounded-lg border border-border bg-card p-5">
        <div>
          <p className="text-sm font-medium text-foreground">
            Pilih Dimensi Profil Lulusan Relevan (8 Dimensi Resmi CP
            Informatika)
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Sesuai SK Kepala BSKAP 046/H/KR/2025. Pilih dimensi yang benar-benar
            dikembangkan pada aktivitas pembelajaran modul ini.
          </p>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          {GRADUATE_PROFILE_DIMENSIONS.map((dimension) => {
            const checked = selectedSet.has(dimension);
            return (
              <label
                key={dimension}
                className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm transition-colors ${
                  checked
                    ? "border-primary bg-primary/5 font-medium text-foreground"
                    : "border-border bg-background/50 text-foreground/80 hover:border-primary/40"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleDimension(dimension)}
                  className="size-4 accent-primary"
                />
                <span>{dimension}</span>
              </label>
            );
          })}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="pd_notes">
            Catatan Integrasi Profil Lulusan (Opsional)
          </Label>
          <Textarea
            id="pd_notes"
            value={content.data.notes}
            onChange={(e) =>
              onChange({
                format: "structured",
                data: { ...content.data, notes: e.target.value },
              })
            }
            placeholder="Jelaskan secara singkat bagaimana dimensi terpilih diwujudkan dalam kegiatan kelas..."
          />
        </div>
      </div>
    );
  }

  if (sectionType === "trigger_questions") {
    const content = value as TriggerQuestionsContent;
    const questions = content.data.questions;

    const addQuestion = () => {
      const trimmed = newQuestion.trim();
      if (!trimmed) return;
      onChange({
        format: "structured",
        data: { questions: [...questions, trimmed] },
      });
      setNewQuestion("");
    };

    const updateQuestion = (index: number, nextText: string) => {
      const next = questions.map((q, i) => (i === index ? nextText : q));
      onChange({ format: "structured", data: { questions: next } });
    };

    const removeQuestion = (index: number) => {
      onChange({
        format: "structured",
        data: { questions: questions.filter((_, i) => i !== index) },
      });
    };

    return (
      <div className="space-y-4 rounded-lg border border-border bg-card p-5">
        <div className="space-y-2.5">
          {questions.length === 0 ? (
            <p className="rounded-md border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
              Belum ada pertanyaan pemantik. Tambahkan pertanyaan terbuka untuk
              memantik rasa ingin tahu peserta didik.
            </p>
          ) : (
            questions.map((question, index) => (
              <div key={index} className="flex items-start gap-2">
                <span className="mt-2.5 text-xs font-semibold text-muted-foreground">
                  {index + 1}.
                </span>
                <Input
                  value={question}
                  onChange={(e) => updateQuestion(index, e.target.value)}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="text-destructive"
                  onClick={() => removeQuestion(index)}
                  aria-label={`Hapus pertanyaan ${index + 1}`}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))
          )}
        </div>

        <div className="flex gap-2 pt-2">
          <Input
            value={newQuestion}
            onChange={(e) => setNewQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addQuestion();
              }
            }}
            placeholder="Ketik pertanyaan pemantik baru lalu tekan Tambah..."
          />
          <Button type="button" onClick={addQuestion}>
            <Plus aria-hidden="true" />
            Tambah
          </Button>
        </div>
      </div>
    );
  }

  if (sectionType === "references") {
    const content = value as ReferencesContent;
    const items = content.data.items;

    const addItem = (item: ReferenceItem) => {
      onChange({
        format: "structured",
        data: { items: [...items, item] },
      });
    };

    const handleAddManual = () => {
      if (!refTitle.trim() || !refSource.trim()) return;
      addItem({
        title: refTitle.trim(),
        source: refSource.trim(),
        url: refUrl.trim(),
        page_or_section: refPage.trim(),
        curriculum_reference_id: null,
        verified_by_teacher: true,
      });
      setRefTitle("");
      setRefSource("");
      setRefUrl("");
      setRefPage("");
    };

    const handleInsertFromCurriculum = (ref: CurriculumReferenceRecord) => {
      if (items.some((i) => i.curriculum_reference_id === ref.id)) return;
      addItem({
        title: ref.title,
        source: ref.source_name,
        url: ref.source_url ?? "",
        page_or_section: ref.page_or_section ?? "",
        curriculum_reference_id: ref.id,
        verified_by_teacher: true,
      });
    };

    const removeItem = (index: number) => {
      onChange({
        format: "structured",
        data: { items: items.filter((_, i) => i !== index) },
      });
    };

    return (
      <div className="space-y-5 rounded-lg border border-border bg-card p-5">
        {curriculumReferences.length > 0 ? (
          <div className="space-y-2 rounded-md border border-border bg-muted/40 p-3.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Sisipkan dari Referensi Kurikulum Terverifikasi
            </p>
            <div className="flex flex-wrap gap-2">
              {curriculumReferences.map((ref) => {
                const alreadyAdded = items.some(
                  (i) => i.curriculum_reference_id === ref.id
                );
                return (
                  <Button
                    key={ref.id}
                    type="button"
                    size="sm"
                    variant={alreadyAdded ? "secondary" : "outline"}
                    disabled={alreadyAdded}
                    onClick={() => handleInsertFromCurriculum(ref)}
                  >
                    {alreadyAdded ? "✓ " : "+ "}
                    {ref.title}
                  </Button>
                );
              })}
            </div>
          </div>
        ) : null}

        <div className="space-y-2.5">
          {items.length === 0 ? (
            <p className="rounded-md border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
              Belum ada referensi tercatat pada modul ini.
            </p>
          ) : (
            items.map((item, index) => (
              <div
                key={`${item.title}-${index}`}
                className="flex items-start justify-between gap-3 rounded-md border border-border bg-background/60 p-3 text-sm"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-foreground">{item.title}</p>
                    <Badge
                      variant={item.verified_by_teacher ? "default" : "muted"}
                    >
                      {item.verified_by_teacher
                        ? "Terverifikasi Guru"
                        : "Perlu Diverifikasi"}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {item.source}
                    {item.page_or_section ? ` · ${item.page_or_section}` : ""}
                  </p>
                  {item.url ? (
                    <p className="text-xs text-primary">{item.url}</p>
                  ) : null}
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="text-destructive"
                  onClick={() => removeItem(index)}
                  aria-label={`Hapus referensi ${item.title}`}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))
          )}
        </div>

        <div className="grid gap-3 rounded-md border border-border bg-muted/20 p-3.5 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="mref_title">Judul Sumber Belajar</Label>
            <Input
              id="mref_title"
              value={refTitle}
              onChange={(e) => setRefTitle(e.target.value)}
              placeholder="Contoh: Buku Informatika SMA Kelas X"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="mref_source">Penerbit / Penulis</Label>
            <Input
              id="mref_source"
              value={refSource}
              onChange={(e) => setRefSource(e.target.value)}
              placeholder="Contoh: Kemendikbudristek"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="mref_page">Halaman / Bagian (Opsional)</Label>
            <Input
              id="mref_page"
              value={refPage}
              onChange={(e) => setRefPage(e.target.value)}
              placeholder="Bab 7, hal. 135–148"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="mref_url">URL (Opsional)</Label>
            <Input
              id="mref_url"
              type="url"
              value={refUrl}
              onChange={(e) => setRefUrl(e.target.value)}
              placeholder="https://..."
            />
          </div>
          <div className="flex justify-end sm:col-span-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleAddManual}
              disabled={!refTitle.trim() || !refSource.trim()}
            >
              <Plus aria-hidden="true" />
              Tambah Referensi
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
