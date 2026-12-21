import { beforeEach, describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createMockSupabaseClient } from "../helpers/mock-supabase";
import {
  createAssessmentItemSchema,
  MVP_PRIMARY_QUESTION_TYPES,
  QUESTION_TYPES,
} from "@/schemas/assessment";
import {
  AssessmentServiceError,
  calculateAssessmentTotalScore,
  createAssessment,
  createAssessmentItem,
  deleteAssessment,
  deleteAssessmentItem,
  listAssessmentsByModule,
  replaceItemObjectives,
  updateAssessment,
  updateAssessmentItem,
  upsertAssessmentRubric,
} from "@/services/assessments/assessment.service";
import { approveAIGeneration } from "@/services/ai/generators/generation.service";
import { AIServiceError } from "@/services/ai/types/provider";

const USER_A = "11111111-1111-4111-8111-111111111111";
const USER_B = "22222222-2222-4222-8222-222222222222";
const PROJECT_A = "33333333-3333-4333-8333-333333333333";
const PROJECT_B = "44444444-4444-4444-8444-444444444444";
const MODULE_A = "55555555-5555-4555-8555-555555555555";
const TP_A1 = "66666666-6666-4666-8666-666666666666";
const TP_A2 = "77777777-7777-4777-8777-777777777777";
const TP_B1 = "88888888-8888-4888-8888-888888888888";
const GEN_AI_ITEMS = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

describe("Assessment Lab CRUD, Scoring, Rubric, Mapping, & AI Approval (P7-T7)", () => {
  let supabase: SupabaseClient;

  beforeEach(() => {
    supabase = createMockSupabaseClient(
      {
        projects: [
          {
            id: PROJECT_A,
            user_id: USER_A,
            name: "Proyek Variabel Informatika",
            education_level: "SMA",
            phase: "E",
            grade: "X",
            subject: "Informatika",
            topic: "Variabel dan Tipe Data",
            allocation_minutes: 90,
            status: "draft",
            deleted_at: null,
            created_at: "2026-12-21T00:00:00.000Z",
            updated_at: "2026-12-21T00:00:00.000Z",
          },
          {
            id: PROJECT_B,
            user_id: USER_B,
            name: "Proyek User B",
            education_level: "SMA",
            phase: "E",
            grade: "X",
            subject: "Informatika",
            topic: "Loop",
            allocation_minutes: 90,
            status: "draft",
            deleted_at: null,
            created_at: "2026-12-21T00:00:00.000Z",
            updated_at: "2026-12-21T00:00:00.000Z",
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
            created_at: "2026-12-21T00:00:00.000Z",
            updated_at: "2026-12-21T00:00:00.000Z",
          },
        ],
        learning_objectives: [
          {
            id: TP_A1,
            project_id: PROJECT_A,
            learning_outcome_id: "99999999-9999-4999-8999-999999999999",
            code: "TP-E.1",
            description: "Menjelaskan konsep variabel dan penamaan yang valid.",
            sequence_number: 1,
            approval_status: "approved",
            created_at: "2026-12-21T00:00:00.000Z",
            updated_at: "2026-12-21T00:00:00.000Z",
          },
          {
            id: TP_A2,
            project_id: PROJECT_A,
            learning_outcome_id: "99999999-9999-4999-8999-999999999999",
            code: "TP-E.2",
            description: "Membedakan tipe data bilangan bulat, teks, dan boolean.",
            sequence_number: 2,
            approval_status: "approved",
            created_at: "2026-12-21T00:00:00.000Z",
            updated_at: "2026-12-21T00:00:00.000Z",
          },
          {
            id: TP_B1,
            project_id: PROJECT_B,
            learning_outcome_id: "99999999-9999-4999-8999-999999999999",
            code: "TP-B.1",
            description: "Menjelaskan perulangan.",
            sequence_number: 1,
            approval_status: "approved",
            created_at: "2026-12-21T00:00:00.000Z",
            updated_at: "2026-12-21T00:00:00.000Z",
          },
        ],
        assessments: [],
        assessment_items: [],
        assessment_objectives: [],
        rubrics: [],
        ai_generations: [
          {
            id: GEN_AI_ITEMS,
            user_id: USER_A,
            project_id: PROJECT_A,
            module_id: MODULE_A,
            target_section_id: null,
            generation_type: "assessment_items",
            provider: "gemini",
            model: "gemini-2.5-flash",
            prompt_version: "assessment_items.v1",
            input_data: { generation_type: "assessment_items" },
            output_data: {
              items: [
                {
                  question_type: "multiple_choice",
                  question: "Manakah nama variabel yang valid menurut aturan umum pemrograman?",
                  options: ["1nilai", "nilai_akhir", "nilai akhir", "class"],
                  answer_key: "nilai_akhir",
                  explanation: "Nama variabel tidak boleh diawali angka, mengandung spasi, atau berupa kata kunci.",
                  score: 20,
                  tp_codes: ["TP-E.1"],
                },
                {
                  question_type: "essay",
                  question: "Jelaskan perbedaan tipe data integer dan string beserta contohnya.",
                  options: null,
                  answer_key: "Integer menyimpan bilangan bulat (contoh: 10), string menyimpan teks (contoh: 'Informatika').",
                  explanation: "Tipe data menentukan operasi yang dapat dilakukan pada nilai variabel.",
                  score: 30,
                  tp_codes: ["TP-E.2", "TP-TIDAK-ADA"],
                },
              ],
              rationale: "Mengukur pemahaman konsep variabel dan tipe data.",
              assumptions: ["Siswa sudah mengenal pseudocode dasar."],
            },
            validation_status: "valid",
            approval_status: "pending",
            error_message: null,
            token_usage: { total_tokens: 420 },
            created_at: "2026-12-21T00:00:00.000Z",
          },
        ],
      },
      { currentUserId: USER_A }
    ).supabase;
  });

  it("memvalidasi tipe soal dan mewajibkan minimal 2 opsi untuk pilihan ganda", () => {
    expect(QUESTION_TYPES).toContain("multiple_choice");
    expect(QUESTION_TYPES).toContain("essay");
    expect(MVP_PRIMARY_QUESTION_TYPES).toEqual(["multiple_choice", "essay"]);

    const invalidMc = createAssessmentItemSchema.safeParse({
      question_type: "multiple_choice",
      question: "Pilih satu jawaban yang benar tentang variabel.",
      options: ["Hanya satu opsi"],
      answer_key: "A",
      explanation: "Penjelasan contoh.",
      score: 10,
    });
    expect(invalidMc.success).toBe(false);

    const validEssay = createAssessmentItemSchema.safeParse({
      question_type: "essay",
      question: "Jelaskan fungsi variabel dalam algoritma.",
      answer_key: "Menyimpan data sementara.",
      explanation: "Variabel adalah wadah penyimpanan bernama.",
      score: 25,
    });
    expect(validEssay.success).toBe(true);
  });

  it("mendukung CRUD asesmen, butir soal, hitung total skor, dan rubrik upsert", async () => {
    const assessment = await createAssessment(supabase, USER_A, MODULE_A, {
      title: "Kuis Formatif Variabel",
      assessment_type: "formative",
      description: "Asesmen akhir pertemuan 1.",
    });
    expect(assessment.total_score).toBe(0);
    expect(assessment.items).toHaveLength(0);

    const updatedAssessment = await updateAssessment(supabase, USER_A, assessment.id, {
      title: "Kuis Formatif Variabel & Tipe Data",
    });
    expect(updatedAssessment.title).toBe("Kuis Formatif Variabel & Tipe Data");

    const item1 = await createAssessmentItem(supabase, USER_A, assessment.id, {
      question_type: "multiple_choice",
      question: "Apa hasil penamaan variabel yang benar?",
      options: ["total_skor", "2skor"],
      answer_key: "total_skor",
      explanation: "Tidak boleh diawali angka.",
      score: 20,
    });
    const item2 = await createAssessmentItem(supabase, USER_A, assessment.id, {
      question_type: "essay",
      question: "Berikan 2 contoh tipe data boolean dalam kehidupan sehari-hari.",
      answer_key: "Status lulus (true/false), lampu menyala (on/off).",
      explanation: "Boolean hanya memiliki dua nilai logika.",
      score: 30,
    });
    expect(item1.sequence_number).toBe(1);
    expect(item2.sequence_number).toBe(2);
    expect(item1.approval_status).toBe("draft");

    // Gagal mengubah pilihan ganda menjadi < 2 opsi
    await expect(
      updateAssessmentItem(supabase, USER_A, item1.id, { options: ["Satu saja"] })
    ).rejects.toThrow(AssessmentServiceError);

    // Ubah skor & setujui item
    const updatedItem1 = await updateAssessmentItem(supabase, USER_A, item1.id, {
      score: 25,
      approval_status: "approved",
    });
    expect(updatedItem1.score).toBe(25);
    expect(updatedItem1.approval_status).toBe("approved");

    // Rubrik insert & update (upsert)
    const rubricCreated = await upsertAssessmentRubric(supabase, USER_A, assessment.id, {
      title: "Rubrik Pemahaman Variabel",
      criteria: [
        {
          name: "Ketepatan Konsep",
          weight: 100,
          levels: [
            { label: "Sangat Baik", descriptor: "Menjelaskan tepat dan lengkap.", score: 4 },
            { label: "Perlu Bimbingan", descriptor: "Masih tertukar.", score: 1 },
          ],
        },
      ],
      achievement_criteria: [
        { label: "Tuntas", min_score: 75, description: "Mencapai KKTP." },
      ],
    });
    expect(rubricCreated.title).toBe("Rubrik Pemahaman Variabel");

    const rubricUpdated = await upsertAssessmentRubric(supabase, USER_A, assessment.id, {
      title: "Rubrik Revisi",
      criteria: rubricCreated.criteria,
      achievement_criteria: rubricCreated.achievement_criteria,
    });
    expect(rubricUpdated.id).toBe(rubricCreated.id);
    expect(rubricUpdated.title).toBe("Rubrik Revisi");

    const listed = await listAssessmentsByModule(supabase, USER_A, MODULE_A);
    expect(listed.assessments).toHaveLength(1);
    expect(listed.assessments[0].total_score).toBe(55);
    expect(calculateAssessmentTotalScore(listed.assessments[0].items)).toBe(55);
    expect(listed.assessments[0].rubric?.title).toBe("Rubrik Revisi");

    await deleteAssessmentItem(supabase, USER_A, item2.id);
    const afterDeleteItem = await listAssessmentsByModule(supabase, USER_A, MODULE_A);
    expect(afterDeleteItem.assessments[0].total_score).toBe(25);

    await deleteAssessment(supabase, USER_A, assessment.id);
    const afterDeleteAssessment = await listAssessmentsByModule(supabase, USER_A, MODULE_A);
    expect(afterDeleteAssessment.assessments).toHaveLength(0);
  });

  it("memetakan butir soal ke TP, mendeteksi TP belum terpetakan, dan menolak TP lintas proyek", async () => {
    const assessment = await createAssessment(supabase, USER_A, MODULE_A, {
      title: "Sumatif Bab 1",
      assessment_type: "summative",
    });
    const item = await createAssessmentItem(supabase, USER_A, assessment.id, {
      question_type: "essay",
      question: "Jelaskan mengapa variabel memerlukan nama yang bermakna.",
      answer_key: "Memudahkan keterbacaan dan pemeliharaan kode.",
      explanation: "Clean code mengutamakan penamaan deskriptif.",
      score: 40,
    });

    // Sebelum mapping: semua TP belum terpetakan
    const before = await listAssessmentsByModule(supabase, USER_A, MODULE_A);
    expect(before.mapped_objective_ids).toEqual([]);
    expect(before.unmapped_objective_ids).toEqual([TP_A1, TP_A2]);

    // Mapping valid dengan duplikat ID harus dideduplikasi
    const mapped = await replaceItemObjectives(supabase, USER_A, item.id, [
      TP_A1,
      TP_A1,
    ]);
    expect(mapped.objective_ids).toEqual([TP_A1]);

    const after = await listAssessmentsByModule(supabase, USER_A, MODULE_A);
    expect(after.mapped_objective_ids).toEqual([TP_A1]);
    expect(after.unmapped_objective_ids).toEqual([TP_A2]);

    // Menolak TP dari proyek User B
    await expect(
      replaceItemObjectives(supabase, USER_A, item.id, [TP_B1])
    ).rejects.toThrow(AssessmentServiceError);
  });

  it("menerapkan hasil AI assessment_items sebagai draft dan auto-map kode TP yang valid", async () => {
    const assessment = await createAssessment(supabase, USER_A, MODULE_A, {
      title: "Latihan AI Variabel",
      assessment_type: "formative",
    });

    // Gagal jika targetAssessmentId tidak dikirim
    await expect(
      approveAIGeneration(supabase, USER_A, GEN_AI_ITEMS)
    ).rejects.toThrow(AIServiceError);

    // Gagal jika targetAssessmentId berasal dari proyek lain milik user yang sama
    const OTHER_PROJECT_A = "aaaaaaaa-1111-4111-8111-000000000099";
    const OTHER_MODULE_A = "bbbbbbbb-1111-4111-8111-000000000099";
    const OTHER_ASSESSMENT_A = "cccccccc-1111-4111-8111-000000000099";
    await supabase.from("projects").insert({
      id: OTHER_PROJECT_A,
      user_id: USER_A,
      name: "Proyek A Lain",
      education_level: "SMA",
      phase: "E",
      grade: "X",
      subject: "Informatika",
      topic: "Algoritma",
      allocation_minutes: 90,
      status: "draft",
      deleted_at: null,
    });
    await supabase.from("modules").insert({
      id: OTHER_MODULE_A,
      project_id: OTHER_PROJECT_A,
      title: "Modul A Lain",
      status: "draft",
      version_number: 1,
      deleted_at: null,
    });
    await supabase.from("assessments").insert({
      id: OTHER_ASSESSMENT_A,
      project_id: OTHER_PROJECT_A,
      module_id: OTHER_MODULE_A,
      title: "Asesmen Proyek Lain",
      assessment_type: "formative",
      description: null,
    });

    await expect(
      approveAIGeneration(supabase, USER_A, GEN_AI_ITEMS, undefined, {
        targetAssessmentId: OTHER_ASSESSMENT_A,
      })
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });

    // Pastikan tidak ada item yang sempat masuk ke asesmen proyek lain
    const otherCheck = await listAssessmentsByModule(
      supabase,
      USER_A,
      OTHER_MODULE_A
    );
    expect(otherCheck.assessments[0].items).toHaveLength(0);

    const result = await approveAIGeneration(
      supabase,
      USER_A,
      GEN_AI_ITEMS,
      undefined,
      { targetAssessmentId: assessment.id }
    );
    expect(result.generation.approval_status).toBe("approved");
    expect(result.applied_item_ids).toHaveLength(2);
    expect(result.applied_section_id).toBeNull();
    expect(result.snapshot_created).toBe(false);

    const listed = await listAssessmentsByModule(supabase, USER_A, MODULE_A);
    expect(listed.assessments[0].items).toHaveLength(2);
    expect(listed.assessments[0].total_score).toBe(50);
    // Semua butir soal hasil AI harus berstatus draft sampai guru menyetujui butirnya
    expect(listed.assessments[0].items.every((i) => i.approval_status === "draft")).toBe(
      true
    );
    expect(listed.assessments[0].items[0].objective_ids).toEqual([TP_A1]);
    // TP-TIDAK-ADA diabaikan; hanya TP-E.2 yang valid yang dipetakan
    expect(listed.assessments[0].items[1].objective_ids).toEqual([TP_A2]);
    expect(listed.unmapped_objective_ids).toEqual([]);
  });

  it("mengisolasi asesmen dan butir soal antar pengguna (User B tidak bisa akses data User A)", async () => {
    const assessment = await createAssessment(supabase, USER_A, MODULE_A, {
      title: "Asesmen Privat A",
      assessment_type: "diagnostic",
    });
    const item = await createAssessmentItem(supabase, USER_A, assessment.id, {
      question_type: "essay",
      question: "Sebutkan contoh data numerik di sekitar sekolah.",
      answer_key: "Jumlah siswa, nilai ujian.",
      explanation: "Data numerik dapat dihitung.",
      score: 10,
    });

    await expect(
      listAssessmentsByModule(supabase, USER_B, MODULE_A)
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      updateAssessment(supabase, USER_B, assessment.id, { title: "Hack" })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      deleteAssessment(supabase, USER_B, assessment.id)
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      updateAssessmentItem(supabase, USER_B, item.id, { score: 99 })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      upsertAssessmentRubric(supabase, USER_B, assessment.id, {
        title: "Rubrik B",
        criteria: [
          {
            name: "Kriteria",
            levels: [{ label: "Baik", descriptor: "Ok", score: 4 }],
          },
        ],
      })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
