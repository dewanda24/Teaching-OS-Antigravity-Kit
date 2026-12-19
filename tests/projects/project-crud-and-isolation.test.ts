import { describe, expect, it } from "vitest";
import { createProjectSchema, updateProjectSchema } from "@/schemas/project";
import {
  createProject,
  getProjectById,
  getProjectDependencies,
  listProjects,
  softDeleteProject,
  updateProject,
} from "@/services/projects/project.service";
import { createMockSupabaseClient } from "../helpers/mock-supabase";

const USER_A = "11111111-1111-4111-8111-111111111111";
const USER_B = "22222222-2222-4222-8222-222222222222";

const SAMPLE_PROJECT_INPUT = {
  name: "Contoh Test — Modul Variabel Informatika",
  description: "Data contoh untuk pengujian unit P2-T10",
  education_level: "SMA" as const,
  phase: "E" as const,
  grade: "X" as const,
  subject: "Informatika",
  topic: "Variabel dan Tipe Data",
  allocation_minutes: 90,
  learning_model: "Flipped Classroom Kustom", // menguji D11: free text
  learner_characteristics: "Kelas X heterogen",
  facilities: "Proyektor dan papan tulis (unplugged)",
};

describe("Project Schemas (P2-T8 / P2-T10)", () => {
  it("menerima input proyek valid termasuk model pembelajaran kustom (D11)", () => {
    const parsed = createProjectSchema.safeParse(SAMPLE_PROJECT_INPUT);
    expect(parsed.success).toBe(true);
  });

  it("menolak alokasi waktu <= 0 atau fase di luar MVP (E/F)", () => {
    expect(
      createProjectSchema.safeParse({
        ...SAMPLE_PROJECT_INPUT,
        allocation_minutes: 0,
      }).success
    ).toBe(false);

    expect(
      createProjectSchema.safeParse({
        ...SAMPLE_PROJECT_INPUT,
        phase: "D",
      }).success
    ).toBe(false);
  });

  it("menolak payload update kosong", () => {
    expect(updateProjectSchema.safeParse({}).success).toBe(false);
  });
});

describe("Project CRUD & Ownership Isolation (P2-T8 / P2-T9 / P2-T10)", () => {
  it("menjalankan create, list, detail, update, dan soft delete untuk pemilik proyek", async () => {
    const { supabase } = createMockSupabaseClient({ projects: [] });

    const created = await createProject(supabase, USER_A, SAMPLE_PROJECT_INPUT);
    expect(created.user_id).toBe(USER_A);
    expect(created.status).toBe("draft");
    expect(created.deleted_at).toBeNull();

    const listA = await listProjects(supabase, USER_A);
    expect(listA.items).toHaveLength(1);
    expect(listA.items[0]?.id).toBe(created.id);

    const detail = await getProjectById(supabase, USER_A, created.id);
    expect(detail?.name).toBe(SAMPLE_PROJECT_INPUT.name);

    const updated = await updateProject(supabase, USER_A, created.id, {
      name: "Contoh Test — Variabel Revisi",
      status: "active",
    });
    expect(updated?.name).toBe("Contoh Test — Variabel Revisi");
    expect(updated?.status).toBe("active");

    // Tabel modules & learning_objectives belum ada di Phase 2 → fallback aman 0
    const deps = await getProjectDependencies(supabase, USER_A, created.id);
    expect(deps).toEqual({ modules: 0, objectives: 0 });

    const deleted = await softDeleteProject(supabase, USER_A, created.id);
    expect(deleted?.id).toBe(created.id);
    expect(deleted?.deleted_at).toBeTruthy();

    // Setelah soft delete, tidak lagi muncul di daftar maupun detail
    expect((await listProjects(supabase, USER_A)).items).toHaveLength(0);
    expect(await getProjectById(supabase, USER_A, created.id)).toBeNull();
  });

  it("menghitung jumlah dependensi modul & TP saat tabel terkait tersedia", async () => {
    const projectId = "33333333-3333-4333-8333-333333333333";
    const { supabase } = createMockSupabaseClient({
      projects: [
        {
          id: projectId,
          user_id: USER_A,
          ...SAMPLE_PROJECT_INPUT,
          status: "draft",
          deleted_at: null,
          created_at: "2026-12-19T00:00:00.000Z",
          updated_at: "2026-12-19T00:00:00.000Z",
        },
      ],
      modules: [
        { id: "m1", project_id: projectId, deleted_at: null },
        { id: "m2", project_id: projectId, deleted_at: "2026-12-19T01:00:00.000Z" },
      ],
      learning_objectives: [
        { id: "tp1", project_id: projectId },
        { id: "tp2", project_id: projectId },
      ],
    });

    const deleted = await softDeleteProject(supabase, USER_A, projectId);
    expect(deleted?.dependencies).toEqual({ modules: 1, objectives: 2 });
  });

  it("menerapkan ownership isolation ketat: User B tidak bisa melihat, mengubah, atau menghapus proyek User A", async () => {
    const { supabase } = createMockSupabaseClient({ projects: [] });

    const projectA = await createProject(supabase, USER_A, SAMPLE_PROJECT_INPUT);

    // User B tidak melihat proyek User A di daftar
    const listB = await listProjects(supabase, USER_B);
    expect(listB.items).toHaveLength(0);

    // User B tidak bisa baca detail proyek User A
    expect(await getProjectById(supabase, USER_B, projectA.id)).toBeNull();

    // User B tidak bisa update proyek User A
    expect(
      await updateProject(supabase, USER_B, projectA.id, {
        name: "Diubah User B",
      })
    ).toBeNull();

    // User B tidak bisa hapus proyek User A
    expect(await softDeleteProject(supabase, USER_B, projectA.id)).toBeNull();

    // Proyek User A tetap utuh
    const stillIntact = await getProjectById(supabase, USER_A, projectA.id);
    expect(stillIntact?.name).toBe(SAMPLE_PROJECT_INPUT.name);
    expect(stillIntact?.deleted_at).toBeNull();
  });
});
