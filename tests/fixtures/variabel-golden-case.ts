import type { AIProjectContext } from "@/services/ai/types/provider";

/**
 * GOLDEN CASE FIXTURE (contoh/test — BUKAN data kurikulum resmi).
 * Mengacu pada PRD §18 & AI-GUIDELINES §7:
 * Informatika SMA, Fase E, materi Variabel, alokasi 2 JP (90 menit),
 * TP: "Peserta didik mampu menjelaskan konsep variabel dan mengidentifikasi
 * penggunaan variabel dalam program sederhana."
 */
export const VARIABEL_GOLDEN_CONTEXT: AIProjectContext = {
  project: {
    education_level: "SMA",
    phase: "E",
    grade: "X",
    subject: "Informatika",
    topic: "Variabel",
    allocation_minutes: 90,
    learning_model: "Problem Based Learning",
    learner_characteristics:
      "Peserta didik kelas X heterogen; sebagian baru mengenal pseudocode dan konsep penyimpanan data.",
    facilities:
      "Papan tulis, proyektor, kartu aktivitas unplugged, dan lab komputer opsional.",
  },
  outcomes: [
    {
      phase: "E",
      element: "Berpikir Komputasional",
      description:
        "Contoh kutipan konteks uji (bukan pengganti data resmi di data/curriculum/informatika-cp.json).",
      source_reference: "Fixture test XI.D.2.1",
    },
  ],
  objectives: [
    {
      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      code: "TP-E.1",
      description:
        "Peserta didik mampu menjelaskan konsep variabel dan mengidentifikasi penggunaan variabel dalam program sederhana.",
      approval_status: "approved",
    },
  ],
  curriculum_references: [
    {
      id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      title: "Capaian Pembelajaran Mata Pelajaran Informatika (046/H/KR/2025)",
      source_name: "BSKAP Kemendikdasmen",
      source_url: "https://kurikulum.kemendikdasmen.go.id",
      page_or_section: "Bagian XI.D.2.1",
    },
  ],
  existing_sections_summary: [],
};
