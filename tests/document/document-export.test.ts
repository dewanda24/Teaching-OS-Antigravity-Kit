import { describe, expect, it } from "vitest";
import { createDefaultSectionContent } from "@/schemas/module";
import { buildTeachingModuleDocument } from "@/services/document/document-structure";
import { renderModuleToDocx } from "@/services/document/renderers/docx.renderer";
import { renderModuleToPdf } from "@/services/document/renderers/pdf.renderer";
import {
  DocumentServiceError,
  exportModuleDocument,
  listModuleExports,
} from "@/services/document/document.service";
import { createMockSupabaseClient } from "../helpers/mock-supabase";
import type { SupabaseClient } from "@supabase/supabase-js";

const USER_A = "11111111-1111-4111-8111-111111111111";
const PROJECT_A = "33333333-3333-4333-8333-333333333333";
const MODULE_A = "55555555-5555-4555-8555-555555555555";
const TP_A1 = "66666666-6666-4666-8666-666666666666";

function createSampleDocument() {
  return buildTeachingModuleDocument({
    profile: {
      full_name: "Budi Santoso, S.Kom.",
      school_name: "SMA Negeri 1 Contoh",
      school_address: "Jl. Pendidikan No. 10, Bandung",
      teacher_nip: "199001012020121001",
      principal_name: "Dr. Siti Rahma, M.Pd.",
      school_logo_path: null,
    },
    project: {
      name: "Variabel Informatika",
      education_level: "SMA",
      phase: "E",
      grade: "X",
      subject: "Informatika",
      topic: "Variabel dan Tipe Data",
      allocation_minutes: 90,
      learning_model: "Problem Based Learning",
      facilities: "Laboratorium Komputer, Proyektor",
    },
    module: {
      title: "Modul Ajar Variabel — Pertemuan 1",
      version_number: 2,
      sections: [
        {
          section_type: "general_information",
          title: "Informasi Umum",
          status: "approved",
          sequence_number: 1,
          content: createDefaultSectionContent("general_information", {
            authorName: "Budi Santoso, S.Kom.",
            schoolName: "SMA Negeri 1 Contoh",
            educationLevel: "SMA",
            phase: "E",
            grade: "X",
            subject: "Informatika",
            topic: "Variabel dan Tipe Data",
            allocationMinutes: 90,
          }),
        },
        {
          section_type: "learning_material",
          title: "Materi Pembelajaran",
          status: "approved",
          sequence_number: 7,
          content: {
            format: "tiptap",
            doc: {
              type: "doc",
              content: [
                {
                  type: "heading",
                  attrs: { level: 2 },
                  content: [{ type: "text", text: "Konsep Variabel" }],
                },
                {
                  type: "paragraph",
                  content: [
                    {
                      type: "text",
                      text: "Variabel adalah wadah penyimpanan data yang diberi nama dan dapat berubah selama program berjalan.",
                    },
                  ],
                },
                {
                  type: "codeBlock",
                  content: [{ type: "text", text: "umur = 16\nnama = 'Rani'" }],
                },
              ],
            },
          },
        },
      ],
    },
    objectives: [
      {
        id: TP_A1,
        code: "TP-E.1",
        description: "Peserta didik mampu menjelaskan konsep variabel dalam program sederhana.",
      },
    ],
    activities: [
      {
        sequence_number: 1,
        stage: "core",
        title: "Eksplorasi Kotak Variabel",
        instructions: "Peserta didik memodelkan variabel menggunakan kartu berlabel.",
        duration_minutes: 45,
        method: "Diskusi",
        media_resources: "Kartu label",
        objective_ids: [TP_A1],
      },
    ],
    assessments: [
      {
        title: "Kuis Formatif Variabel",
        assessment_type: "formative",
        description: "Evaluasi konsep dasar variabel.",
        total_score: 20,
        items: [
          {
            sequence_number: 1,
            question_type: "multiple_choice",
            question: "Manakah nama variabel yang valid?",
            options: ["nilai_1", "1nilai"],
            answer_key: "nilai_1",
            explanation: "Nama variabel tidak boleh diawali angka.",
            score: 20,
            objective_ids: [TP_A1],
          },
        ],
        rubric: {
          title: "Rubrik Pemahaman",
          criteria: [
            {
              name: "Ketepatan Konsep",
              weight: 100,
              levels: [
                {
                  label: "Mahir",
                  descriptor: "Menjelaskan variabel dengan tepat.",
                  score: 4,
                },
              ],
            },
          ],
        },
      },
    ],
    generatedAt: "2026-12-21T00:00:00.000Z",
  });
}

function attachMockStorage(
  supabase: SupabaseClient,
  options?: { failUpload?: boolean }
) {
  const uploaded = new Map<string, { bytes: Buffer; contentType: string }>();
  (supabase as unknown as { storage: unknown }).storage = {
    from(bucket: string) {
      return {
        async upload(
          path: string,
          data: Buffer | Uint8Array,
          meta?: { contentType?: string }
        ) {
          if (options?.failUpload) {
            return { data: null, error: { message: "Storage full" } };
          }
          uploaded.set(`${bucket}/${path}`, {
            bytes: Buffer.from(data),
            contentType: meta?.contentType ?? "application/octet-stream",
          });
          return { data: { path }, error: null };
        },
        async createSignedUrl(path: string) {
          return {
            data: {
              signedUrl: `https://mock-storage.local/${bucket}/${path}?token=signed`,
            },
            error: null,
          };
        },
        async download() {
          return { data: null, error: { message: "Not found" } };
        },
        async remove() {
          return { data: [], error: null };
        },
      };
    },
  };
  return uploaded;
}

describe("Document Engine Structure, DOCX/PDF Renderers, & Failure Handling (P9-T7)", () => {
  it("membangun struktur dokumen netral dengan identitas sekolah, section, aktivitas, dan asesmen", () => {
    const doc = createSampleDocument();
    expect(doc.school.school_name).toBe("SMA Negeri 1 Contoh");
    expect(doc.school.teacher_nip).toBe("199001012020121001");
    expect(doc.school.principal_name).toBe("Dr. Siti Rahma, M.Pd.");
    expect(doc.metadata.module_version).toBe(2);
    expect(doc.total_activity_minutes).toBe(45);
    expect(doc.activities[0].tp_codes).toEqual(["TP-E.1"]);
    expect(doc.assessments[0].questions[0].tp_codes).toEqual(["TP-E.1"]);
    expect(doc.sections[1].blocks.some((b) => b.type === "code")).toBe(true);
  });

  it("merender file DOCX valid (magic bytes PK ZIP) dan tidak kosong", async () => {
    const buffer = await renderModuleToDocx(createSampleDocument());
    expect(buffer.length).toBeGreaterThan(2000);
    // DOCX adalah arsip ZIP yang diawali "PK"
    expect(buffer[0]).toBe(0x50); // P
    expect(buffer[1]).toBe(0x4b); // K
  });

  it("merender file PDF valid (header %PDF-) dan tidak kosong", async () => {
    const buffer = await renderModuleToPdf(createSampleDocument());
    expect(buffer.length).toBeGreaterThan(1000);
    expect(buffer.subarray(0, 5).toString("ascii")).toBe("%PDF-");
  });

  it("mencatat status completed saat ekspor sukses dan status failed saat upload/render gagal", async () => {
    const { supabase } = createMockSupabaseClient({
      profiles: [
        {
          id: USER_A,
          full_name: "Budi Santoso, S.Kom.",
          school_name: "SMA Negeri 1 Contoh",
          school_address: "Jl. Pendidikan No. 10",
          teacher_nip: "19900101",
          principal_name: "Kepala Sekolah",
          school_logo_path: null,
          subject: "Informatika",
        },
      ],
      projects: [
        {
          id: PROJECT_A,
          user_id: USER_A,
          name: "Proyek Variabel",
          education_level: "SMA",
          phase: "E",
          grade: "X",
          subject: "Informatika",
          topic: "Variabel",
          allocation_minutes: 90,
          status: "draft",
          deleted_at: null,
        },
      ],
      modules: [
        {
          id: MODULE_A,
          project_id: PROJECT_A,
          title: "Modul Variabel",
          status: "draft",
          version_number: 1,
          deleted_at: null,
        },
      ],
      module_sections: [
        {
          id: "55555555-5555-4555-8555-555555555501",
          module_id: MODULE_A,
          section_type: "general_information",
          title: "Informasi Umum",
          content: createDefaultSectionContent("general_information", {
            authorName: "Budi",
            schoolName: "SMAN 1",
            topic: "Variabel",
          }),
          sequence_number: 1,
          status: "draft",
        },
      ],
      learning_objectives: [],
      activities: [],
      activity_objectives: [],
      assessments: [],
      assessment_items: [],
      assessment_objectives: [],
      rubrics: [],
      document_exports: [],
    });

    const uploaded = attachMockStorage(supabase, { failUpload: false });

    const docxResult = await exportModuleDocument(
      supabase,
      USER_A,
      MODULE_A,
      "docx"
    );
    expect(docxResult.status).toBe("completed");
    expect(docxResult.format).toBe("docx");
    expect(docxResult.download_url).toContain("token=signed");
    expect(uploaded.has(`exports/${docxResult.storage_path}`)).toBe(true);

    // Simulasikan kegagalan upload storage -> row tercatat sebagai failed
    attachMockStorage(supabase, { failUpload: true });
    await expect(
      exportModuleDocument(supabase, USER_A, MODULE_A, "pdf")
    ).rejects.toThrow(DocumentServiceError);

    const history = await listModuleExports(supabase, USER_A, MODULE_A);
    expect(history).toHaveLength(2);
    expect(history.some((h) => h.status === "completed")).toBe(true);
    const failed = history.find((h) => h.status === "failed");
    expect(failed?.error_message).toContain("Storage full");
  });
});
