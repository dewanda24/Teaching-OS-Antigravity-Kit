import {
  GRADUATE_PROFILE_DIMENSIONS,
  SECTION_DEFINITION_MAP,
  type SectionType,
} from "@/schemas/module";
import type { AIProjectContext } from "../types/provider";

export const PROMPT_VERSIONS = {
  module_section: "module_section.v1",
  activities: "activities.v1",
  assessment_items: "assessment_items.v1",
} as const;

const SYSTEM_BASE_RULES = [
  "Anda adalah asisten perancang perangkat pembelajaran Informatika SMA/SMK profesional berbahasa Indonesia baku.",
  "PRINSIP WAJIB:",
  "1. Anda hanyalah asisten; guru adalah pengambil keputusan akhir. Semua hasil berstatus DRAFT.",
  "2. DILARANG mengarang Capaian Pembelajaran (CP), nomor regulasi, atau URL referensi yang tidak ada dalam konteks.",
  "3. DILARANG mengarang kode Tujuan Pembelajaran (TP) baru. Hanya rujuk kode TP yang diberikan di konteks.",
  "4. Perhatikan kondisi sarana (plugged atau unplugged) dan alokasi waktu (menit) proyek.",
  "5. Nyatakan asumsi penting secara jujur pada field `assumptions` dan jelaskan alasan pedagogis pada field `rationale` (Explainable AI).",
  "6. Keluarkan HANYA objek JSON valid tanpa teks tambahan di luar JSON.",
].join("\n");

function describeExpectedContentShape(sectionType: SectionType): string {
  switch (sectionType) {
    case "general_information":
      return `{
  "format": "structured",
  "data": {
    "author_name": "",
    "school_name": "",
    "academic_year": "",
    "education_level": "SMA|SMK",
    "phase": "E|F",
    "grade": "X|XI|XII",
    "subject": "Informatika",
    "topic": "string",
    "allocation_minutes": 90,
    "learning_model": "string",
    "facilities": "string"
  }
}`;
    case "profile_dimensions":
      return `{
  "format": "structured",
  "data": {
    "dimensions": ["pilih HANYA dari: ${GRADUATE_PROFILE_DIMENSIONS.join(", ")}"],
    "notes": "penjelasan singkat integrasi dimensi terpilih dalam pembelajaran"
  }
}`;
    case "trigger_questions":
      return `{
  "format": "structured",
  "data": {
    "questions": ["pertanyaan pemantik 1", "pertanyaan pemantik 2"]
  }
}`;
    case "references":
      return `{
  "format": "structured",
  "data": {
    "items": [
      {
        "title": "judul referensi dari daftar curriculum_references",
        "source": "nama sumber",
        "url": "URL HANYA jika ada di curriculum_references, selain itu string kosong",
        "page_or_section": "halaman/bagian",
        "curriculum_reference_id": "UUID dari curriculum_references atau null",
        "verified_by_teacher": false
      }
    ]
  }
}`;
    default:
      return `{
  "format": "tiptap",
  "doc": {
    "type": "doc",
    "content": [
      { "type": "heading", "attrs": { "level": 3 }, "content": [{ "type": "text", "text": "Subjudul" }] },
      { "type": "paragraph", "content": [{ "type": "text", "text": "Isi paragraf berbahasa Indonesia baku." }] }
    ]
  }
}`;
  }
}

export function buildModuleSectionPrompt(
  sectionType: SectionType,
  context: AIProjectContext
): {
  promptVersion: string;
  systemPrompt: string;
  userPrompt: string;
} {
  const def = SECTION_DEFINITION_MAP.get(sectionType);
  const title = def?.title ?? sectionType;
  const desc = def?.description ?? "";

  const userPrompt = [
    `Susun draft untuk bagian modul ajar: "${title}" (section_type: "${sectionType}").`,
    `Deskripsi bagian: ${desc}`,
    "",
    "KONTEKS PROYEK DARI DATABASE:",
    JSON.stringify(context, null, 2),
    "",
    "FORMAT OUTPUT JSON WAJIB:",
    `{
  "content": ${describeExpectedContentShape(sectionType)},
  "rationale": "Alasan pedagogis singkat mengapa rancangan ini sesuai dengan TP, karakteristik peserta didik, sarana, dan alokasi waktu.",
  "assumptions": ["Asumsi yang diambil (mis. kondisi kelas atau prasyarat)"],
  "referenced_tp_codes": ["Daftar kode TP dari konteks yang dirujuk, boleh kosong jika belum ada TP"]
}`,
  ].join("\n");

  return {
    promptVersion: PROMPT_VERSIONS.module_section,
    systemPrompt: SYSTEM_BASE_RULES,
    userPrompt,
  };
}

export function buildActivitiesPrompt(context: AIProjectContext): {
  promptVersion: string;
  systemPrompt: string;
  userPrompt: string;
} {
  const userPrompt = [
    `Susun rancangan aktivitas pembelajaran (opening, core, closing) dengan total duration_minutes TIDAK MELEBIHI ${context.project.allocation_minutes} menit.`,
    "",
    "KONTEKS PROYEK DARI DATABASE:",
    JSON.stringify(context, null, 2),
    "",
    "FORMAT OUTPUT JSON WAJIB:",
    `{
  "activities": [
    {
      "title": "Judul aktivitas",
      "stage": "opening | core | closing",
      "description": "Ringkasan tujuan aktivitas",
      "instructions": "Instruksi langkah jelas untuk guru dan peserta didik",
      "duration_minutes": 15,
      "method": "Diskusi / Demonstrasi / Praktik",
      "media_resources": "Media sesuai facilities proyek",
      "tp_codes": ["Kode TP valid dari konteks"]
    }
  ],
  "rationale": "Alasan pemilihan alur kegiatan dan pembagian waktu",
  "assumptions": ["Asumsi pelaksanaan kelas"]
}`,
  ].join("\n");

  return {
    promptVersion: PROMPT_VERSIONS.activities,
    systemPrompt: SYSTEM_BASE_RULES,
    userPrompt,
  };
}

export function buildAssessmentItemsPrompt(context: AIProjectContext): {
  promptVersion: string;
  systemPrompt: string;
  userPrompt: string;
} {
  const userPrompt = [
    "Susun butir soal asesmen yang selaras dengan TP proyek (setiap butir wajib menunjuk minimal satu kode TP valid dari konteks).",
    "",
    "KONTEKS PROYEK DARI DATABASE:",
    JSON.stringify(context, null, 2),
    "",
    "FORMAT OUTPUT JSON WAJIB:",
    `{
  "items": [
    {
      "question_type": "multiple_choice | true_false | short_answer | essay | practical | project | observation",
      "question": "Teks pertanyaan jelas dan terukur",
      "options": ["A. ...", "B. ...", "C. ...", "D. ..."],
      "answer_key": "Kunci jawaban",
      "explanation": "Pembahasan konsep Informatika yang benar",
      "score": 10,
      "tp_codes": ["Kode TP valid dari konteks"]
    }
  ],
  "rationale": "Alasan pemilihan tipe soal dan keselarasan dengan TP",
  "assumptions": ["Asumsi penilaian"]
}`,
  ].join("\n");

  return {
    promptVersion: PROMPT_VERSIONS.assessment_items,
    systemPrompt: SYSTEM_BASE_RULES,
    userPrompt,
  };
}
