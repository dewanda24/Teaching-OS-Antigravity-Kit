import { describe, expect, it } from "vitest";
import {
  GRADUATE_PROFILE_DIMENSIONS,
  SECTION_TYPES,
  createDefaultSectionContent,
  validateSectionContent,
} from "@/schemas/module";
import {
  createModuleVersionSnapshot,
  createModuleWithDefaultSections,
  duplicateModule,
  getModuleWithSections,
  listModuleVersions,
  updateModuleSection,
} from "@/services/modules/module.service";
import { createMockSupabaseClient } from "../helpers/mock-supabase";

const USER_A = "11111111-1111-4111-8111-111111111111";
const USER_B = "22222222-2222-4222-8222-222222222222";
const PROJECT_A = "33333333-3333-4333-8333-333333333333";

function setupMockModuleDb() {
  return createMockSupabaseClient({
    profiles: [
      {
        id: USER_A,
        full_name: "Budi Santoso, S.Kom.",
        institution: "SMA Negeri 1 Contoh",
        subject: "Informatika",
        school_name: "SMA Negeri 1 Contoh",
        school_address: "Jl. Pendidikan No. 1",
        teacher_nip: null,
        principal_name: null,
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
        name: "Contoh Test — Proyek Variabel",
        description: null,
        education_level: "SMA",
        phase: "E",
        grade: "X",
        subject: "Informatika",
        topic: "Variabel",
        allocation_minutes: 90,
        status: "draft",
        learner_characteristics: "Heterogen",
        learning_model: "Problem Based Learning",
        facilities: "Proyektor dan papan tulis",
        curriculum_version_id: null,
        deleted_at: null,
        created_at: "2026-12-19T00:00:00.000Z",
        updated_at: "2026-12-19T00:00:00.000Z",
      },
    ],
    modules: [],
    module_sections: [],
    module_versions: [],
  });
}

describe("Zod Schema 12 section_type (P4-T2 / P4-T8)", () => {
  it("memvalidasi konten default seluruh 12 section_type dan 8 dimensi profil lulusan resmi", () => {
    expect(SECTION_TYPES).toHaveLength(12);
    expect(GRADUATE_PROFILE_DIMENSIONS).toHaveLength(8);

    for (const sectionType of SECTION_TYPES) {
      const content = createDefaultSectionContent(sectionType);
      expect(validateSectionContent(sectionType, content).success).toBe(true);
    }

    // Tolak dimensi profil di luar 8 dimensi resmi
    expect(
      validateSectionContent("profile_dimensions", {
        format: "structured",
        data: { dimensions: ["Dimensi Fiktif"], notes: "" },
      }).success
    ).toBe(false);

    // Tolak format tiptap yang dikirim ke section structured
    expect(
      validateSectionContent("trigger_questions", {
        format: "tiptap",
        doc: { type: "doc", content: [] },
      }).success
    ).toBe(false);
  });
});

describe("Module Builder CRUD, If-Match Conflict, Duplicate, & Version Snapshot (P4-T8)", () => {
  it("membuat modul + 12 section otomatis, update section dengan If-Match, duplikasi, snapshot, dan isolasi User B", async () => {
    const { supabase } = setupMockModuleDb();

    const created = await createModuleWithDefaultSections(
      supabase,
      USER_A,
      PROJECT_A,
      { title: "Modul Ajar Variabel Informatika" }
    );

    expect(created.sections).toHaveLength(12);
    expect(created.sections.map((s) => s.section_type)).toEqual([
      ...SECTION_TYPES,
    ]);

    const generalInfo = created.sections.find(
      (s) => s.section_type === "general_information"
    );
    expect(generalInfo?.status).toBe("draft");

    const materialSection = created.sections.find(
      (s) => s.section_type === "learning_material"
    )!;
    expect(materialSection.status).toBe("empty");

    // Update section dengan If-Match valid
    const updatedMaterial = await updateModuleSection(
      supabase,
      USER_A,
      materialSection.id,
      {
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
                    text: "Variabel adalah wadah bernama untuk menyimpan nilai data.",
                  },
                ],
              },
            ],
          },
        },
        status: "approved",
      },
      { ifMatch: materialSection.updated_at }
    );
    expect(updatedMaterial.status).toBe("approved");

    // Deteksi konflik If-Match basi (D14)
    await expect(
      updateModuleSection(
        supabase,
        USER_A,
        materialSection.id,
        {
          content: {
            format: "tiptap",
            doc: { type: "doc", content: [{ type: "paragraph" }] },
          },
        },
        { ifMatch: "2020-01-01T00:00:00.000Z" }
      )
    ).rejects.toMatchObject({ code: "CONFLICT" });

    // Simpan snapshot versi
    const snapshotV1 = await createModuleVersionSnapshot(
      supabase,
      USER_A,
      created.id,
      { label: "Versi siap tinjau" }
    );
    expect(snapshotV1.version_number).toBe(1);
    expect(snapshotV1.snapshot.sections).toHaveLength(12);
    expect(await listModuleVersions(supabase, USER_A, created.id)).toHaveLength(
      1
    );

    // Duplikasi modul menyalin 12 section dan menurunkan status approved -> draft
    const copy = await duplicateModule(supabase, USER_A, created.id);
    expect(copy.title).toContain("(Salinan)");
    expect(copy.sections).toHaveLength(12);
    const copiedMaterial = copy.sections.find(
      (s) => s.section_type === "learning_material"
    );
    expect(copiedMaterial?.status).toBe("draft");

    // Isolasi kepemilikan: User B tidak bisa membaca, mengubah, atau menduplikasi modul User A
    await expect(
      getModuleWithSections(supabase, USER_B, created.id)
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      updateModuleSection(supabase, USER_B, materialSection.id, {
        status: "draft",
      })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      duplicateModule(supabase, USER_B, created.id)
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
