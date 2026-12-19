import { describe, expect, it } from "vitest";
import {
  approveAIGeneration,
  buildProjectContextFromDb,
  generateAIDraft,
  listProjectAIGenerations,
  rejectAIGeneration,
} from "@/services/ai/generators/generation.service";
import {
  AIServiceError,
  type AIProvider,
  type StructuredRequest,
} from "@/services/ai/types/provider";
import { validatePedagogicalOutput } from "@/services/ai/validators/pedagogical.validator";
import {
  createModuleWithDefaultSections,
  getModuleWithSections,
  listModuleVersions,
  updateModuleSection,
} from "@/services/modules/module.service";
import { VARIABEL_GOLDEN_CONTEXT } from "../fixtures/variabel-golden-case";
import { createMockSupabaseClient } from "../helpers/mock-supabase";

const USER_A = "11111111-1111-4111-8111-111111111111";
const USER_B = "22222222-2222-4222-8222-222222222222";
const PROJECT_A = "33333333-3333-4333-8333-333333333333";
const OFFICIAL_CV = "44444444-4444-4444-8444-444444444444";
const OFFICIAL_CP = "55555555-5555-4555-8555-555555555555";
const OFFICIAL_REF = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function createMockAIProvider(
  handler: (attempt: number) => unknown
): AIProvider {
  let calls = 0;
  return {
    name: "gemini",
    model: "gemini-2.5-flash",
    async generateText() {
      return { text: "ok", model: "gemini-2.5-flash", provider: "gemini" };
    },
    async generateStructured<T>(req: StructuredRequest<T>) {
      calls += 1;
      const raw = handler(calls);
      const parsed = req.schema.safeParse(raw);
      if (!parsed.success) {
        throw new AIServiceError(
          "AI_INVALID_OUTPUT",
          "Schema tidak cocok pada mock provider."
        );
      }
      return {
        data: parsed.data,
        rawText: JSON.stringify(parsed.data),
        model: "gemini-2.5-flash",
        provider: "gemini",
        tokenUsage: {
          prompt_tokens: 120,
          completion_tokens: 80,
          total_tokens: 200,
        },
      };
    },
    async checkAvailability() {
      return true;
    },
  };
}

function setupAIMockDb() {
  return createMockSupabaseClient(
    {
      profiles: [
        {
          id: USER_A,
          full_name: "Rahasia Guru",
          institution: "SMA Rahasia",
          subject: "Informatika",
          school_name: "SMA Rahasia 99",
          teacher_nip: "198001012010011001",
          school_address: "Jl. Rahasia",
          principal_name: "Kepala Sekolah Rahasia",
          avatar_url: null,
          school_logo_path: null,
          created_at: "2026-12-19T00:00:00.000Z",
          updated_at: "2026-12-19T00:00:00.000Z",
        },
      ],
      projects: [
        {
          id: PROJECT_A,
          user_id: USER_A,
          name: "Contoh Test — Variabel 2 JP",
          description: null,
          education_level: "SMA",
          phase: "E",
          grade: "X",
          subject: "Informatika",
          topic: "Variabel",
          allocation_minutes: 90,
          status: "draft",
          learner_characteristics: "Kelas X heterogen",
          learning_model: "Problem Based Learning",
          facilities: "Papan tulis dan kartu unplugged",
          curriculum_version_id: OFFICIAL_CV,
          deleted_at: null,
          created_at: "2026-12-19T00:00:00.000Z",
          updated_at: "2026-12-19T00:00:00.000Z",
        },
      ],
      curriculum_versions: [
        {
          id: OFFICIAL_CV,
          name: "CP Informatika Test",
          version: "046/H/KR/2025",
          effective_year: 2025,
          source_name: "BSKAP",
          source_url: "https://kurikulum.kemendikdasmen.go.id",
          created_by: null,
          created_at: "2026-12-19T00:00:00.000Z",
          updated_at: "2026-12-19T00:00:00.000Z",
        },
      ],
      learning_outcomes: [
        {
          id: OFFICIAL_CP,
          curriculum_version_id: OFFICIAL_CV,
          subject: "Informatika",
          phase: "E",
          element: "Berpikir Komputasional",
          description: "Contoh CP Fase E untuk test pipeline AI.",
          source_reference: "XI.D.2.1",
          created_at: "2026-12-19T00:00:00.000Z",
          updated_at: "2026-12-19T00:00:00.000Z",
        },
      ],
      curriculum_references: [
        {
          id: OFFICIAL_REF,
          curriculum_version_id: OFFICIAL_CV,
          title: "SK BSKAP 046/H/KR/2025",
          reference_type: "regulation",
          source_name: "BSKAP Kemendikdasmen",
          source_url: "https://kurikulum.kemendikdasmen.go.id",
          page_or_section: "XI.D.2.1",
          note: null,
          created_by: null,
          created_at: "2026-12-19T00:00:00.000Z",
          updated_at: "2026-12-19T00:00:00.000Z",
        },
      ],
      learning_objectives: [
        {
          id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          project_id: PROJECT_A,
          learning_outcome_id: OFFICIAL_CP,
          code: "TP-E.1",
          description:
            "Peserta didik mampu menjelaskan konsep variabel dan mengidentifikasi penggunaan variabel dalam program sederhana.",
          sequence_number: 1,
          approval_status: "approved",
          created_at: "2026-12-19T00:00:00.000Z",
          updated_at: "2026-12-19T00:00:00.000Z",
        },
      ],
      modules: [],
      module_sections: [],
      module_versions: [],
      ai_generations: [],
      ai_usage_daily: [],
    },
    { currentUserId: USER_A }
  );
}

describe("Validator Pedagogis Rule-Based — Golden Case Variabel (P5-T9)", () => {
  it("meloloskan output valid golden case dan menolak kode TP palsu, durasi berlebih, & URL palsu", () => {
    const validActivities = validatePedagogicalOutput({
      generationType: "activities",
      context: VARIABEL_GOLDEN_CONTEXT,
      output: {
        activities: [
          {
            title: "Apersepsi Analogi Kotak Berlabel",
            stage: "opening",
            description: "Mengaitkan variabel dengan kotak penyimpanan.",
            instructions: "Guru membawa 3 kotak berlabel skor, nama, dan level.",
            duration_minutes: 15,
            method: "Tanya jawab",
            media_resources: "Kartu unplugged",
            tp_codes: ["TP-E.1"],
          },
          {
            title: "Identifikasi Variabel pada Pseudocode",
            stage: "core",
            description: "Analisis potongan pseudocode sederhana.",
            instructions: "Peserta didik menandai nama dan nilai variabel.",
            duration_minutes: 60,
            method: "Diskusi kelompok",
            media_resources: "Papan tulis",
            tp_codes: ["TP-E.1"],
          },
          {
            title: "Refleksi & Kuis Singkat",
            stage: "closing",
            description: "Menyimpulkan konsep variabel.",
            instructions: "Siswa menuliskan 1 contoh variabel di sekitar.",
            duration_minutes: 15,
            method: "Refleksi",
            media_resources: "Papan tulis",
            tp_codes: ["TP-E.1"],
          },
        ],
        rationale: "Total 90 menit sesuai alokasi 2 JP SMA.",
        assumptions: ["Mode unplugged tersedia."],
      },
    });
    expect(validActivities.valid).toBe(true);

    // Tolak total durasi > 90 menit
    const overTime = validatePedagogicalOutput({
      generationType: "activities",
      context: VARIABEL_GOLDEN_CONTEXT,
      output: {
        activities: [
          {
            title: "Praktik Panjang",
            stage: "core",
            description: "Praktik.",
            instructions: "Instruksi panjang untuk praktik.",
            duration_minutes: 100,
            method: "Praktik",
            media_resources: "Papan tulis",
            tp_codes: ["TP-E.1"],
          },
        ],
        rationale: "Contoh durasi berlebih.",
        assumptions: [],
      },
    });
    expect(overTime.valid).toBe(false);
    expect(overTime.errors[0]).toContain("melebihi alokasi waktu");

    // Tolak kode TP palsu & URL palsu pada soal asesmen
    const badAssessment = validatePedagogicalOutput({
      generationType: "assessment_items",
      context: VARIABEL_GOLDEN_CONTEXT,
      output: {
        items: [
          {
            question_type: "multiple_choice",
            question:
              "Lihat https://situs-karangan.example.com lalu jelaskan variabel.",
            options: ["A", "B"],
            answer_key: "A",
            explanation: "Penjelasan singkat konsep variabel.",
            score: 10,
            tp_codes: ["TP-PALSU-99"],
          },
        ],
        rationale: "Uji penolakan URL & TP palsu.",
        assumptions: [],
      },
    });
    expect(badAssessment.valid).toBe(false);
    expect(badAssessment.errors.length).toBeGreaterThanOrEqual(2);
  });

  it("menandai referensi non-curriculum_references sebagai perlu diverifikasi guru", () => {
    const res = validatePedagogicalOutput({
      generationType: "module_section",
      sectionType: "references",
      context: VARIABEL_GOLDEN_CONTEXT,
      output: {
        content: {
          format: "structured",
          data: {
            items: [
              {
                title: "Buku Informatika Tambahan",
                source: "Penerbit Umum",
                url: "",
                page_or_section: "Bab 1",
                curriculum_reference_id: null,
                verified_by_teacher: true,
              },
            ],
          },
        },
        rationale: "Menyarankan buku pendukung.",
        assumptions: [],
        referenced_tp_codes: ["TP-E.1"],
      },
    });

    expect(res.valid).toBe(true);
    expect(res.warnings.length).toBeGreaterThan(0);
    const items = (
      res.sanitizedOutput.content as {
        data: { items: Array<{ verified_by_teacher: boolean }> };
      }
    ).data.items;
    expect(items[0]?.verified_by_teacher).toBe(false);
  });
});

describe("AI Pipeline, Auto-Retry, Rate Limit, Privasi, & Auto-Snapshot Approve (P5-T8)", () => {
  it("tidak mengirim data pribadi (NIP/nama sekolah) ke konteks prompt", async () => {
    const { supabase } = setupAIMockDb();
    const mod = await createModuleWithDefaultSections(
      supabase,
      USER_A,
      PROJECT_A,
      { title: "Modul Variabel" }
    );

    const { context } = await buildProjectContextFromDb(
      supabase,
      USER_A,
      PROJECT_A,
      mod.id
    );
    const serialized = JSON.stringify(context);
    expect(serialized).not.toContain("198001012010011001");
    expect(serialized).not.toContain("SMA Rahasia 99");
    expect(serialized).not.toContain("Rahasia Guru");
  });

  it("melakukan 1x retry otomatis, menyimpan draft tanpa menimpa modul, auto-snapshot saat approve section approved, dan menegakkan rate limit", async () => {
    const { supabase } = setupAIMockDb();
    const mod = await createModuleWithDefaultSections(
      supabase,
      USER_A,
      PROJECT_A,
      { title: "Modul Variabel" }
    );

    const triggerSec = mod.sections.find(
      (s) => s.section_type === "trigger_questions"
    )!;

    // Tandai section trigger_questions sebagai approved terlebih dahulu untuk menguji auto-snapshot!
    await updateModuleSection(supabase, USER_A, triggerSec.id, {
      content: {
        format: "structured",
        data: { questions: ["Pertanyaan final awal?"] },
      },
      status: "approved",
    });

    // Attempt 1 mengembalikan format rusak -> attempt 2 berhasil (1x auto-retry)
    const retryingProvider = createMockAIProvider((attempt) => {
      if (attempt === 1) return { broken: true };
      return {
        content: {
          format: "structured",
          data: {
            questions: [
              "Bagaimana komputer mengingat skor permainan yang terus berubah?",
            ],
          },
        },
        rationale: "Mengaitkan variabel dengan skor gim agar konkret bagi Fase E.",
        assumptions: ["Peserta didik pernah memainkan gim digital sederhana."],
        referenced_tp_codes: ["TP-E.1"],
      };
    });

    const draft = await generateAIDraft(
      supabase,
      USER_A,
      {
        project_id: PROJECT_A,
        module_id: mod.id,
        generation_type: "module_section",
        section_type: "trigger_questions",
      },
      { provider: retryingProvider, dailyLimit: 1 }
    );

    expect(draft.approval_status).toBe("pending");
    expect(draft.validation_status).toBe("valid");

    // Konten modul BELUM berubah sebelum disetujui guru
    const beforeApprove = await getModuleWithSections(supabase, USER_A, mod.id);
    const secBefore = beforeApprove.sections.find((s) => s.id === triggerSec.id);
    expect(JSON.stringify(secBefore?.content)).toContain("Pertanyaan final awal?");

    // Permintaan kedua melebihi dailyLimit=1 -> RATE_LIMITED (429)
    await expect(
      generateAIDraft(
        supabase,
        USER_A,
        {
          project_id: PROJECT_A,
          module_id: mod.id,
          generation_type: "module_section",
          section_type: "trigger_questions",
        },
        { provider: retryingProvider, dailyLimit: 1 }
      )
    ).rejects.toMatchObject({ code: "RATE_LIMITED" });

    // User B tidak boleh approve/reject/melihat riwayat milik User A
    await expect(
      approveAIGeneration(supabase, USER_B, draft.generation_id)
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      rejectAIGeneration(supabase, USER_B, draft.generation_id)
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      listProjectAIGenerations(supabase, USER_B, PROJECT_A)
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    // Approve oleh User A -> auto-snapshot module_versions dibuat sebelum menulis konten
    const approved = await approveAIGeneration(
      supabase,
      USER_A,
      draft.generation_id
    );
    expect(approved.snapshot_created).toBe(true);
    expect(approved.generation.approval_status).toBe("approved");
    expect(await listModuleVersions(supabase, USER_A, mod.id)).toHaveLength(1);
  });
});
