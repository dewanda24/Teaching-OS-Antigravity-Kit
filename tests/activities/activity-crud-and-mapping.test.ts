import { describe, expect, it } from "vitest";
import {
  calculateActivityDurationSummary,
  createActivity,
  deleteActivity,
  listActivitiesByModule,
  reorderActivities,
  replaceActivityObjectives,
  updateActivity,
} from "@/services/activities/activity.service";
import { createMockSupabaseClient } from "../helpers/mock-supabase";

const USER_A = "11111111-1111-4111-8111-111111111111";
const USER_B = "22222222-2222-4222-8222-222222222222";
const PROJECT_A = "33333333-3333-4333-8333-333333333333";
const PROJECT_B = "44444444-4444-4444-8444-444444444444";
const MODULE_A = "55555555-5555-4555-8555-555555555555";
const TP_A1 = "66666666-6666-4666-8666-666666666666";
const TP_A2 = "77777777-7777-4777-8777-777777777777";
const TP_B1 = "88888888-8888-4888-8888-888888888888";

function setupMockActivityDb() {
  return createMockSupabaseClient({
    projects: [
      {
        id: PROJECT_A,
        user_id: USER_A,
        name: "Contoh Test — Variabel Informatika",
        education_level: "SMA",
        phase: "E",
        grade: "X",
        subject: "Informatika",
        topic: "Variabel",
        allocation_minutes: 90,
        status: "draft",
        deleted_at: null,
        created_at: "2026-12-21T00:00:00.000Z",
        updated_at: "2026-12-21T00:00:00.000Z",
      },
      {
        id: PROJECT_B,
        user_id: USER_B,
        name: "Contoh Test — Proyek User B",
        education_level: "SMA",
        phase: "E",
        grade: "X",
        subject: "Informatika",
        topic: "Jaringan",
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
        title: "Modul Ajar Variabel",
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
        description: "Menjelaskan konsep variabel.",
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
        description: "Mengidentifikasi variabel pada program sederhana.",
        sequence_number: 2,
        approval_status: "draft",
        created_at: "2026-12-21T00:00:00.000Z",
        updated_at: "2026-12-21T00:00:00.000Z",
      },
      {
        id: TP_B1,
        project_id: PROJECT_B,
        learning_outcome_id: "99999999-9999-4999-8999-999999999999",
        code: "TP-B.1",
        description: "TP milik proyek User B.",
        sequence_number: 1,
        approval_status: "draft",
        created_at: "2026-12-21T00:00:00.000Z",
        updated_at: "2026-12-21T00:00:00.000Z",
      },
    ],
    activities: [],
    activity_objectives: [],
  });
}

describe("Perhitungan Durasi Aktivitas (P6-T3 / P6-T5)", () => {
  it("menghitung status under, exact, dan over serta rincian per tahap", () => {
    const under = calculateActivityDurationSummary(
      [
        { stage: "opening", duration_minutes: 15 },
        { stage: "core", duration_minutes: 50 },
      ],
      90
    );
    expect(under).toEqual({
      allocation_minutes: 90,
      total_minutes: 65,
      remaining_minutes: 25,
      by_stage: { opening: 15, core: 50, closing: 0 },
      status: "under",
    });

    const exact = calculateActivityDurationSummary(
      [
        { stage: "opening", duration_minutes: 15 },
        { stage: "core", duration_minutes: 60 },
        { stage: "closing", duration_minutes: 15 },
      ],
      90
    );
    expect(exact.status).toBe("exact");
    expect(exact.remaining_minutes).toBe(0);

    const over = calculateActivityDurationSummary(
      [
        { stage: "opening", duration_minutes: 20 },
        { stage: "core", duration_minutes: 65 },
        { stage: "closing", duration_minutes: 15 },
      ],
      90
    );
    expect(over.status).toBe("over");
    expect(over.total_minutes).toBe(100);
    expect(over.remaining_minutes).toBe(-10);
  });
});

describe("CRUD Aktivitas, Reorder, Mapping TP & Isolasi Kepemilikan (P6-T5)", () => {
  it("menjalankan alur CRUD, reorder, mapping TP ↔ aktivitas, tolak TP lintas proyek, dan isolasi User B", async () => {
    const { supabase } = setupMockActivityDb();

    const act1 = await createActivity(supabase, USER_A, MODULE_A, {
      title: "Apersepsi Analogi Kotak Berlabel",
      description: "Mengenalkan variabel secara konkret.",
      instructions: "Guru menampilkan 3 kotak berlabel skor, nama, dan level.",
      activity_type: "apperception",
      stage: "opening",
      learning_model: "Problem Based Learning",
      method: "Tanya jawab",
      media_resources: "Kartu unplugged",
      duration_minutes: 15,
    });

    const act2 = await createActivity(supabase, USER_A, MODULE_A, {
      title: "Eksplorasi Variabel pada Pseudocode",
      description: "Identifikasi nama, tipe, dan nilai variabel.",
      instructions: "Siswa berkelompok menandai variabel pada lembar kerja.",
      activity_type: "guided_practice",
      stage: "core",
      duration_minutes: 60,
    });

    const act3 = await createActivity(supabase, USER_A, MODULE_A, {
      title: "Refleksi & Kuis Singkat",
      instructions: "Siswa menuliskan 1 contoh variabel di kehidupan sehari-hari.",
      activity_type: "reflection",
      stage: "closing",
      duration_minutes: 15,
    });

    expect([act1.sequence_number, act2.sequence_number, act3.sequence_number]).toEqual([
      1, 2, 3,
    ]);

    // Mapping hanya TP_A1 ke act2 -> TP_A2 masih unmapped
    const mapped = await replaceActivityObjectives(supabase, USER_A, act2.id, [
      TP_A1,
      TP_A1, // duplikat harus ter-deduplikasi
    ]);
    expect(mapped.objective_ids).toEqual([TP_A1]);

    // Tolak mapping TP milik proyek lain (User B)
    await expect(
      replaceActivityObjectives(supabase, USER_A, act2.id, [TP_B1])
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });

    // Cek ringkasan durasi exact (90 menit) dan deteksi TP_A2 belum terpetakan
    const list = await listActivitiesByModule(supabase, USER_A, MODULE_A);
    expect(list.summary.total_minutes).toBe(90);
    expect(list.summary.status).toBe("exact");
    expect(list.mapped_objective_ids).toEqual([TP_A1]);
    expect(list.unmapped_objective_ids).toEqual([TP_A2]);

    // Reorder [act2, act1, act3]
    const reordered = await reorderActivities(supabase, USER_A, MODULE_A, [
      act2.id,
      act1.id,
      act3.id,
    ]);
    expect(reordered.items.map((i) => i.id)).toEqual([
      act2.id,
      act1.id,
      act3.id,
    ]);
    expect(reordered.items.map((i) => i.sequence_number)).toEqual([1, 2, 3]);

    // Update durasi sehingga total melebihi alokasi (over)
    const updated = await updateActivity(supabase, USER_A, act2.id, {
      duration_minutes: 75,
    });
    expect(updated.duration_minutes).toBe(75);
    const afterUpdate = await listActivitiesByModule(supabase, USER_A, MODULE_A);
    expect(afterUpdate.summary.total_minutes).toBe(105);
    expect(afterUpdate.summary.status).toBe("over");

    // Isolasi kepemilikan: User B tidak bisa melihat, mengubah, atau menghapus aktivitas User A
    await expect(
      listActivitiesByModule(supabase, USER_B, MODULE_A)
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      updateActivity(supabase, USER_B, act1.id, { title: "Dibajak" })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      deleteActivity(supabase, USER_B, act1.id)
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      replaceActivityObjectives(supabase, USER_B, act1.id, [])
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    // Hapus aktivitas oleh pemilik
    const deleted = await deleteActivity(supabase, USER_A, act3.id);
    expect(deleted.id).toBe(act3.id);
    const afterDelete = await listActivitiesByModule(supabase, USER_A, MODULE_A);
    expect(afterDelete.items).toHaveLength(2);
    expect(afterDelete.summary.total_minutes).toBe(90);
    expect(afterDelete.summary.status).toBe("exact");
  });
});
