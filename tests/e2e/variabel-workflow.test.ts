import fs from "node:fs";
import path from "node:path";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createProject } from "@/services/projects/project.service";
import {
  createCurriculumVersion,
  createObjective,
  createOutcome,
  createPathway,
  replacePathwayItems,
} from "@/services/curriculum/curriculum.service";
import {
  createModuleVersionSnapshot,
  createModuleWithDefaultSections,
  getModuleWithSections,
  updateModuleSection,
} from "@/services/modules/module.service";
import {
  approveAIGeneration,
  generateAIDraft,
} from "@/services/ai/generators/generation.service";
import type { AIProvider } from "@/services/ai/types/provider";
import {
  createActivity,
  listActivitiesByModule,
  replaceActivityObjectives,
} from "@/services/activities/activity.service";
import {
  createAssessment,
  createAssessmentItem,
  listAssessmentsByModule,
  replaceItemObjectives,
  upsertAssessmentRubric,
} from "@/services/assessments/assessment.service";
import {
  runModuleAudit,
  updateAuditFindingStatus,
} from "@/services/audits/audit.service";
import {
  exportModuleDocument,
  getModuleDocumentPreview,
} from "@/services/document/document.service";
import { createMockSupabaseClient } from "../helpers/mock-supabase";

const USER_A = "11111111-1111-4111-8111-111111111111";
const USER_B = "22222222-2222-4222-8222-222222222222";

function attachInMemoryStorage(supabase: SupabaseClient) {
  const files = new Map<string, Buffer>();
  (supabase as unknown as { storage: unknown }).storage = {
    from(bucket: string) {
      return {
        async upload(filePath: string, data: Buffer | Uint8Array) {
          files.set(`${bucket}/${filePath}`, Buffer.from(data));
          return { data: { path: filePath }, error: null };
        },
        async createSignedUrl(filePath: string) {
          return {
            data: {
              signedUrl: `https://mock-storage.local/${bucket}/${filePath}?signed=ok`,
            },
            error: null,
          };
        },
        async download(filePath: string) {
          const found = files.get(`${bucket}/${filePath}`);
          if (!found) {
            return { data: null, error: { message: "Not found" } };
          }
          return {
            data: {
              async arrayBuffer() {
                return found.buffer.slice(
                  found.byteOffset,
                  found.byteOffset + found.byteLength
                );
              },
            },
            error: null,
          };
        },
        async remove() {
          return { data: [], error: null };
        },
      };
    },
  };
  return files;
}

describe("End-to-End MVP Workflow: Variabel Informatika (PRD §18)", () => {
  it("menjalankan siklus utuh: Proyek -> CP/TP/ATP -> Modul 12 section -> AI Draft/Approve -> Aktivitas -> Asesmen/Rubrik -> Audit -> Ekspor DOCX & PDF -> Isolasi User B", async () => {
    const { supabase } = createMockSupabaseClient(
      {
        profiles: [
          {
            id: USER_A,
            full_name: "Budi Santoso, S.Kom.",
            institution: "SMA Negeri 1 Contoh",
            subject: "Informatika",
            school_name: "SMA Negeri 1 Contoh",
            school_address: "Jl. Pendidikan No. 1, Bandung",
            teacher_nip: "199001012020121001",
            principal_name: "Dr. Siti Rahma, M.Pd.",
            school_logo_path: null,
            avatar_url: null,
            created_at: "2026-12-21T00:00:00.000Z",
            updated_at: "2026-12-21T00:00:00.000Z",
          },
        ],
        projects: [],
        curriculum_versions: [],
        learning_outcomes: [],
        curriculum_references: [],
        learning_objectives: [],
        learning_pathways: [],
        learning_pathway_items: [],
        modules: [],
        module_sections: [],
        module_versions: [],
        ai_generations: [],
        ai_usage_daily: [],
        activities: [],
        activity_objectives: [],
        assessments: [],
        assessment_items: [],
        assessment_objectives: [],
        rubrics: [],
        audits: [],
        document_exports: [],
      },
      { currentUserId: USER_A }
    );
    const storageFiles = attachInMemoryStorage(supabase);

    // 1. Buat proyek Variabel Informatika (SMA, Fase E, Kelas X, 90 menit / 2 JP)
    const project = await createProject(supabase, USER_A, {
      name: "Pembelajaran Variabel Informatika",
      description: "Uji alur end-to-end MVP Teaching OS.",
      education_level: "SMA",
      phase: "E",
      grade: "X",
      subject: "Informatika",
      topic: "Variabel dan Tipe Data",
      allocation_minutes: 90,
      learning_model: "Problem Based Learning",
      learner_characteristics: "Siswa kelas X heterogen.",
      facilities: "Papan tulis, proyektor, lab komputer.",
    });

    // 2. Kurikulum (CP buatan pengguna untuk isolasi uji + TP + ATP)
    const version = await createCurriculumVersion(supabase, USER_A, {
      name: "Kurikulum Uji Variabel",
      version: "1.0",
      effective_year: 2025,
      source_name: "Fixture Uji Internal",
      source_url: "https://example.local",
    });
    const outcome = await createOutcome(supabase, USER_A, version.id, {
      subject: "Informatika",
      phase: "E",
      element: "Berpikir Komputasional",
      description: "Contoh CP uji untuk pengujian alur kerja end-to-end.",
      source_reference: "Fixture E2E",
    });
    const tp1 = await createObjective(supabase, USER_A, project.id, {
      learning_outcome_id: outcome.id,
      code: "TP-E.1",
      description:
        "Peserta didik mampu menjelaskan konsep variabel dalam program sederhana.",
    });
    const tp2 = await createObjective(supabase, USER_A, project.id, {
      learning_outcome_id: outcome.id,
      code: "TP-E.2",
      description:
        "Peserta didik mampu mengidentifikasi penggunaan variabel dan tipe data.",
    });
    const pathway = await createPathway(supabase, USER_A, project.id, {
      name: "ATP Pertemuan Variabel",
      description: "Urutan belajar dari konsep ke identifikasi.",
    });
    const mappedAtp = await replacePathwayItems(supabase, USER_A, pathway.id, [
      tp1.id,
      tp2.id,
    ]);
    expect(mappedAtp).toHaveLength(2);

    // 3. Buat Modul Ajar (otomatis 12 section)
    const mod = await createModuleWithDefaultSections(
      supabase,
      USER_A,
      project.id,
      { title: "Modul Ajar Variabel & Tipe Data" }
    );
    expect(mod.sections).toHaveLength(12);

    // Jalankan Audit awal (sebelum lengkap) -> harus menemukan kekurangan nyata
    const earlyAudit = await runModuleAudit(supabase, USER_A, mod.id);
    const earlyRules = new Set(earlyAudit.findings.map((f) => f.rule_id));
    expect(earlyRules.has("RULE-002")).toBe(true);
    expect(earlyRules.has("RULE-003")).toBe(true);
    expect(earlyRules.has("RULE-004")).toBe(true);
    expect(earlyRules.has("RULE-006")).toBe(true);

    // Ubah status 1 temuan menjadi resolved
    const resolved = await updateAuditFindingStatus(
      supabase,
      USER_A,
      earlyAudit.audit_id,
      0,
      "resolved"
    );
    expect(resolved.finding.status).toBe("resolved");

    // 4. AI Draft & Approve untuk section learning_material
    const fakeProvider: AIProvider = {
      name: "mock-gemini",
      model: "gemini-2.5-flash",
      async checkAvailability() {
        return true;
      },
      async generateText() {
        return {
          text: "ok",
          provider: "mock-gemini",
          model: "gemini-2.5-flash",
        };
      },
      async generateStructured({ schema }) {
        const candidate = {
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
                      text: "Variabel adalah tempat penyimpanan data bernama dalam memori program untuk mendukung TP-E.1 dan TP-E.2.",
                    },
                  ],
                },
                {
                  type: "codeBlock",
                  content: [
                    {
                      type: "text",
                      text: "skor = 80\nnama_siswa = 'Rina'\nlulus = true",
                    },
                  ],
                },
              ],
            },
          },
          rationale: "Materi langsung selaras dengan TP-E.1 dan TP-E.2.",
          assumptions: ["Siswa memahami operasi hitung dasar."],
          referenced_tp_codes: ["TP-E.1", "TP-E.2"],
        };
        const parsed = schema.parse(candidate);
        return {
          data: parsed,
          rawText: JSON.stringify(candidate),
          provider: "mock-gemini",
          model: "gemini-2.5-flash",
          tokenUsage: {
            prompt_tokens: 180,
            completion_tokens: 120,
            total_tokens: 300,
          },
        };
      },
    };

    const draft = await generateAIDraft(
      supabase,
      USER_A,
      {
        project_id: project.id,
        module_id: mod.id,
        generation_type: "module_section",
        section_type: "learning_material",
        context: "Berikan contoh pseudocode sederhana.",
      },
      { provider: fakeProvider, dailyLimit: 20 }
    );
    expect(draft.approval_status).toBe("pending");

    const approvedDraft = await approveAIGeneration(
      supabase,
      USER_A,
      draft.generation_id
    );
    expect(approvedDraft.generation.approval_status).toBe("approved");

    // Lengkapi section learning_objectives agar RULE-002 lolos bersih
    const tpSection = mod.sections.find(
      (s) => s.section_type === "learning_objectives"
    )!;
    await updateModuleSection(supabase, USER_A, tpSection.id, {
      status: "approved",
      content: {
        format: "tiptap",
        doc: {
          type: "doc",
          content: [
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  text: "Peserta didik mampu menjelaskan konsep variabel dan mengidentifikasi tipe data dalam program sederhana.",
                },
              ],
            },
          ],
        },
      },
    });

    await createModuleVersionSnapshot(supabase, USER_A, mod.id, {
      label: "Snapshot E2E Sebelum Ekspor",
    });

    // 5. Susun Aktivitas Learning Designer (total 90 menit = tepat alokasi!)
    const act1 = await createActivity(supabase, USER_A, mod.id, {
      title: "Apersepsi Kotak Berlabel",
      instructions:
        "Guru menampilkan dua kotak berlabel nama dan skor untuk memperkenalkan konsep penyimpanan nilai.",
      activity_type: "apperception",
      stage: "opening",
      duration_minutes: 15,
    });
    const act2 = await createActivity(supabase, USER_A, mod.id, {
      title: "Eksplorasi Variabel pada Pseudocode",
      instructions:
        "Peserta didik bekerja berpasangan mengidentifikasi nama variabel dan tipe data dari 5 contoh pseudocode.",
      activity_type: "guided_practice",
      stage: "core",
      duration_minutes: 60,
    });
    const act3 = await createActivity(supabase, USER_A, mod.id, {
      title: "Refleksi & Kesimpulan",
      instructions:
        "Guru bersama peserta didik menyimpulkan aturan penamaan variabel dan manfaat tipe data.",
      activity_type: "reflection",
      stage: "closing",
      duration_minutes: 15,
    });
    await replaceActivityObjectives(supabase, USER_A, act1.id, [tp1.id]);
    await replaceActivityObjectives(supabase, USER_A, act2.id, [tp1.id, tp2.id]);
    await replaceActivityObjectives(supabase, USER_A, act3.id, [tp2.id]);

    const actList = await listActivitiesByModule(supabase, USER_A, mod.id);
    expect(actList.summary.total_minutes).toBe(90);
    expect(actList.summary.status).toBe("exact");
    expect(actList.unmapped_objective_ids).toEqual([]);

    // 6. Susun Asesmen + Soal + Rubrik + Mapping semua TP
    const assessment = await createAssessment(supabase, USER_A, mod.id, {
      title: "Kuis Formatif Variabel",
      assessment_type: "formative",
      description:
        "Mengukur ketercapaian konsep variabel dan identifikasi tipe data pada program sederhana.",
    });
    const item1 = await createAssessmentItem(supabase, USER_A, assessment.id, {
      question_type: "multiple_choice",
      question: "Manakah nama variabel yang valid?",
      options: ["nilai_akhir", "1nilai", "nilai akhir"],
      answer_key: "nilai_akhir",
      explanation: "Nama variabel tidak boleh diawali angka atau berspasi.",
      score: 40,
      approval_status: "approved",
    });
    const item2 = await createAssessmentItem(supabase, USER_A, assessment.id, {
      question_type: "essay",
      question:
        "Identifikasi variabel dan tipe data pada baris: total = 15000; aktif = true.",
      answer_key: "total (integer), aktif (boolean).",
      explanation: "Bilangan bulat bertipe integer dan true/false bertipe boolean.",
      score: 60,
      approval_status: "approved",
    });
    await replaceItemObjectives(supabase, USER_A, item1.id, [tp1.id]);
    await replaceItemObjectives(supabase, USER_A, item2.id, [tp2.id]);
    await upsertAssessmentRubric(supabase, USER_A, assessment.id, {
      title: "Rubrik Pemahaman Variabel",
      criteria: [
        {
          name: "Ketepatan Konsep",
          weight: 50,
          levels: [
            { label: "Sangat Baik", descriptor: "Tepat dan runtut.", score: 4 },
            { label: "Cukup", descriptor: "Sebagian tepat.", score: 2 },
          ],
        },
        {
          name: "Identifikasi Tipe Data",
          weight: 50,
          levels: [
            { label: "Sangat Baik", descriptor: "Semua benar.", score: 4 },
          ],
        },
      ],
    });

    const asmList = await listAssessmentsByModule(supabase, USER_A, mod.id);
    expect(asmList.assessments[0].total_score).toBe(100);
    expect(asmList.unmapped_objective_ids).toEqual([]);

    // 7. Jalankan Audit final -> HARUS 0 temuan (error: 0, warning: 0, info: 0)!
    const finalAudit = await runModuleAudit(supabase, USER_A, mod.id);
    expect(finalAudit.findings).toEqual([]);
    expect(finalAudit.summary).toContain("tanpa temuan");

    // 8. Pratinjau & Ekspor DOCX + PDF nyata lalu validasi ulang struktur PDF & ZIP DOCX
    const preview = await getModuleDocumentPreview(supabase, USER_A, mod.id);
    expect(preview.metadata.module_title).toBe("Modul Ajar Variabel & Tipe Data");
    expect(preview.total_activity_minutes).toBe(90);
    expect(preview.assessments[0].total_score).toBe(100);

    const docxExport = await exportModuleDocument(
      supabase,
      USER_A,
      mod.id,
      "docx"
    );
    const pdfExport = await exportModuleDocument(
      supabase,
      USER_A,
      mod.id,
      "pdf"
    );
    expect(docxExport.status).toBe("completed");
    expect(pdfExport.status).toBe("completed");

    const docxBytes = storageFiles.get(`exports/${docxExport.storage_path}`)!;
    const pdfBytes = storageFiles.get(`exports/${pdfExport.storage_path}`)!;
    expect(docxBytes.subarray(0, 2).toString("ascii")).toBe("PK");
    expect(docxBytes.length).toBeGreaterThan(4000);

    // Parse ulang PDF hasil ekspor dengan pdf-lib untuk memastikan struktur halaman sah
    const parsedPdf = await PDFDocument.load(pdfBytes);
    expect(parsedPdf.getPageCount()).toBeGreaterThanOrEqual(2);

    // Simpan contoh hasil ekspor di scratch agar bisa dibuka langsung bila diinginkan
    const scratchDir =
      "C:/Users/jhfjkh/.gemini/antigravity/brain/5b62d48d-940f-4c2b-a332-c633c84dddda/scratch";
    fs.mkdirSync(scratchDir, { recursive: true });
    fs.writeFileSync(path.join(scratchDir, "e2e-variabel.docx"), docxBytes);
    fs.writeFileSync(path.join(scratchDir, "e2e-variabel.pdf"), pdfBytes);

    // 9. Isolasi User B
    await expect(
      getModuleWithSections(supabase, USER_B, mod.id)
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      runModuleAudit(supabase, USER_B, mod.id)
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      exportModuleDocument(supabase, USER_B, mod.id, "pdf")
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  }, 30000);
});
