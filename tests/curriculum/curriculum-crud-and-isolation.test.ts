import { describe, expect, it } from "vitest";
import {
  CurriculumServiceError,
  createCurriculumVersion,
  createObjective,
  createOutcome,
  createPathway,
  createReference,
  deleteObjective,
  deleteOutcome,
  deleteReference,
  listCurriculumVersions,
  listObjectivesByProject,
  listOutcomesByVersion,
  listPathwaysByProject,
  reorderObjectives,
  replacePathwayItems,
  updateObjective,
  updateOutcome,
  updateReference,
} from "@/services/curriculum/curriculum.service";
import { createMockSupabaseClient } from "../helpers/mock-supabase";

const USER_A = "11111111-1111-4111-8111-111111111111";
const USER_B = "22222222-2222-4222-8222-222222222222";
const PROJECT_A = "33333333-3333-4333-8333-333333333333";
const PROJECT_B = "44444444-4444-4444-8444-444444444444";
const OFFICIAL_VERSION_ID = "55555555-5555-4555-8555-555555555555";
const OFFICIAL_OUTCOME_E = "66666666-6666-4666-8666-666666666666";
const OFFICIAL_OUTCOME_D = "77777777-7777-4777-8777-777777777777";
const OFFICIAL_REF_ID = "88888888-8888-4888-8888-888888888888";

function setupMockCurriculumDb() {
  return createMockSupabaseClient({
    projects: [
      {
        id: PROJECT_A,
        user_id: USER_A,
        name: "Contoh Test — Proyek A",
        education_level: "SMA",
        phase: "E",
        grade: "X",
        subject: "Informatika",
        topic: "Variabel",
        allocation_minutes: 90,
        status: "draft",
        curriculum_version_id: OFFICIAL_VERSION_ID,
        deleted_at: null,
        created_at: "2026-12-19T00:00:00.000Z",
        updated_at: "2026-12-19T00:00:00.000Z",
      },
      {
        id: PROJECT_B,
        user_id: USER_B,
        name: "Contoh Test — Proyek B",
        education_level: "SMK",
        phase: "F",
        grade: "XI",
        subject: "Informatika",
        topic: "Algoritma",
        allocation_minutes: 90,
        status: "draft",
        curriculum_version_id: null,
        deleted_at: null,
        created_at: "2026-12-19T00:00:00.000Z",
        updated_at: "2026-12-19T00:00:00.000Z",
      },
    ],
    curriculum_versions: [
      {
        id: OFFICIAL_VERSION_ID,
        name: "Contoh Test — Kurikulum Resmi (Read-Only)",
        version: "v1-test",
        effective_year: 2025,
        source_name: "Contoh Sumber Test",
        source_url: null,
        created_by: null, // DATA RESMI
        created_at: "2026-12-19T00:00:00.000Z",
        updated_at: "2026-12-19T00:00:00.000Z",
      },
    ],
    learning_outcomes: [
      {
        id: OFFICIAL_OUTCOME_E,
        curriculum_version_id: OFFICIAL_VERSION_ID,
        subject: "Informatika",
        phase: "E",
        element: "Berpikir Komputasional",
        description: "Contoh teks CP resmi Fase E untuk pengujian read-only.",
        source_reference: "Bagian test 2.1",
        created_at: "2026-12-19T00:00:00.000Z",
        updated_at: "2026-12-19T00:00:00.000Z",
      },
      {
        id: OFFICIAL_OUTCOME_D,
        curriculum_version_id: OFFICIAL_VERSION_ID,
        subject: "Informatika",
        phase: "D",
        element: "Berpikir Komputasional",
        description: "Contoh CP Fase D (non-MVP, harus disembunyikan).",
        source_reference: "Bagian test 1.1",
        created_at: "2026-12-19T00:00:00.000Z",
        updated_at: "2026-12-19T00:00:00.000Z",
      },
    ],
    curriculum_references: [
      {
        id: OFFICIAL_REF_ID,
        curriculum_version_id: OFFICIAL_VERSION_ID,
        title: "Contoh Referensi Resmi Test",
        reference_type: "regulation",
        source_name: "Contoh Sumber Resmi",
        source_url: null,
        page_or_section: "Hal. 1",
        note: null,
        created_by: null, // REFERENSI RESMI
        created_at: "2026-12-19T00:00:00.000Z",
        updated_at: "2026-12-19T00:00:00.000Z",
      },
    ],
    learning_objectives: [],
    learning_pathways: [],
    learning_pathway_items: [],
  });
}

describe("Proteksi Data Resmi (created_by is null) & Filter Fase MVP (P3-T9)", () => {
  it("menyembunyikan Fase D dari tampilan MVP dan menolak modifikasi CP/Referensi resmi", async () => {
    const { supabase } = setupMockCurriculumDb();

    const outcomes = await listOutcomesByVersion(
      supabase,
      USER_A,
      OFFICIAL_VERSION_ID
    );
    expect(outcomes).toHaveLength(1);
    expect(outcomes[0]?.phase).toBe("E");

    await expect(
      createOutcome(supabase, USER_A, OFFICIAL_VERSION_ID, {
        subject: "Informatika",
        phase: "E",
        description: "Mencoba menyisipkan CP ke kurikulum resmi",
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    await expect(
      updateOutcome(supabase, USER_A, OFFICIAL_OUTCOME_E, {
        description: "Mencoba mengubah CP resmi",
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    await expect(
      deleteOutcome(supabase, USER_A, OFFICIAL_OUTCOME_E)
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    await expect(
      updateReference(supabase, USER_A, OFFICIAL_REF_ID, {
        title: "Mencoba mengubah referensi resmi",
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    await expect(
      deleteReference(supabase, USER_A, OFFICIAL_REF_ID)
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("mengizinkan guru menambahkan referensi pribadi pada versi resmi tanpa mengubah referensi resmi", async () => {
    const { supabase } = setupMockCurriculumDb();

    const customRef = await createReference(
      supabase,
      USER_A,
      OFFICIAL_VERSION_ID,
      {
        title: "Catatan Buku Guru Kelas X",
        reference_type: "guideline",
        source_name: "Buku Informatika SMA",
        page_or_section: "Bab 2 hal. 40",
      }
    );
    expect(customRef.created_by).toBe(USER_A);

    // User B tidak boleh mengedit atau menghapus referensi pribadi User A
    await expect(
      updateReference(supabase, USER_B, customRef.id, { title: "Bajak" })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      deleteReference(supabase, USER_B, customRef.id)
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("CRUD CP, TP, ATP & Isolasi Kepemilikan (P3-T9)", () => {
  it("menjalankan CRUD penuh CP, TP, pengurutan TP, dan ATP milik User A serta menolak akses User B", async () => {
    const { supabase } = setupMockCurriculumDb();

    // User A buat versi kurikulum pribadi + CP pribadi
    const versionA = await createCurriculumVersion(supabase, USER_A, {
      name: "Kurikulum SMK Informatika Pribadi",
      version: "2025-v1",
      effective_year: 2025,
      source_name: "KOSP SMK Contoh",
    });
    expect(versionA.created_by).toBe(USER_A);

    // User B hanya melihat versi resmi, bukan versi pribadi User A
    const versionsForB = await listCurriculumVersions(supabase, USER_B);
    expect(versionsForB.map((v) => v.id)).toEqual([OFFICIAL_VERSION_ID]);

    const cpA = await createOutcome(supabase, USER_A, versionA.id, {
      subject: "Informatika",
      phase: "E",
      element: "Berpikir Komputasional",
      description: "Contoh CP pribadi User A untuk pengujian CRUD.",
      source_reference: "KOSP hal. 3",
    });

    // User B tidak bisa mengubah CP pribadi User A
    await expect(
      updateOutcome(supabase, USER_B, cpA.id, { description: "Diubah B" })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    // User A buat 2 TP (satu dari CP resmi, satu dari CP pribadi)
    const tp1 = await createObjective(supabase, USER_A, PROJECT_A, {
      learning_outcome_id: OFFICIAL_OUTCOME_E,
      code: "TP-E.1",
      description: "Peserta didik mampu menjelaskan konsep variabel.",
    });
    const tp2 = await createObjective(supabase, USER_A, PROJECT_A, {
      learning_outcome_id: cpA.id,
      code: "TP-E.2",
      description:
        "Peserta didik mampu mengidentifikasi variabel dalam program sederhana.",
    });

    // Kode TP duplikat ditolak dengan CONFLICT
    await expect(
      createObjective(supabase, USER_A, PROJECT_A, {
        learning_outcome_id: cpA.id,
        code: "TP-E.1",
        description: "Kode duplikat yang harus ditolak oleh service.",
      })
    ).rejects.toMatchObject({ code: "CONFLICT" });

    // CP yang masih dipakai TP tidak boleh dihapus (CONFLICT)
    await expect(deleteOutcome(supabase, USER_A, cpA.id)).rejects.toMatchObject(
      { code: "CONFLICT" }
    );

    // Reorder TP: balik urutan menjadi [tp2, tp1]
    const reordered = await reorderObjectives(supabase, USER_A, PROJECT_A, [
      tp2.id,
      tp1.id,
    ]);
    expect(reordered.map((o) => o.id)).toEqual([tp2.id, tp1.id]);
    expect(reordered.map((o) => o.sequence_number)).toEqual([1, 2]);

    // Approval TP: setelah approved, AI tidak boleh mengubah deskripsi; guru boleh
    const approvedTp = await updateObjective(
      supabase,
      USER_A,
      tp1.id,
      { approval_status: "approved" },
      { actor: "user" }
    );
    expect(approvedTp.approval_status).toBe("approved");

    await expect(
      updateObjective(
        supabase,
        USER_A,
        tp1.id,
        { description: "Diubah diam-diam oleh AI" },
        { actor: "ai" }
      )
    ).rejects.toBeInstanceOf(CurriculumServiceError);

    // ATP: buat pathway dan susun urutan TP
    const pathway = await createPathway(supabase, USER_A, PROJECT_A, {
      name: "ATP Semester 1",
      description: "Urutan belajar Variabel",
    });
    const items = await replacePathwayItems(supabase, USER_A, pathway.id, [
      tp1.id,
      tp2.id,
    ]);
    expect(items.map((i) => i.learning_objective_id)).toEqual([tp1.id, tp2.id]);
    expect(items.map((i) => i.sequence_number)).toEqual([1, 2]);

    // Isolasi proyek: User B tidak bisa akses TP maupun ATP proyek User A
    await expect(
      listObjectivesByProject(supabase, USER_B, PROJECT_A)
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      listPathwaysByProject(supabase, USER_B, PROJECT_A)
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      replacePathwayItems(supabase, USER_B, pathway.id, [])
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("menolak hapus TP yang masih terhubung ke aktivitas/asesmen kecuali force=true", async () => {
    const { supabase, tables } = setupMockCurriculumDb();
    const tp = await createObjective(supabase, USER_A, PROJECT_A, {
      learning_outcome_id: OFFICIAL_OUTCOME_E,
      code: "TP-E.9",
      description: "Contoh TP yang terhubung ke aktivitas pembelajaran.",
    });

    tables.activity_objectives = [
      { id: "ao-1", activity_id: "act-1", learning_objective_id: tp.id },
    ];

    await expect(
      deleteObjective(supabase, USER_A, tp.id, { force: false })
    ).rejects.toMatchObject({ code: "CONFLICT" });

    const forced = await deleteObjective(supabase, USER_A, tp.id, {
      force: true,
    });
    expect(forced.id).toBe(tp.id);
  });
});
