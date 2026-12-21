import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createDefaultSectionContent } from "@/schemas/module";
import { createMockSupabaseClient } from "../helpers/mock-supabase";

let mockAuthState: {
  supabase: SupabaseClient;
  user: { id: string; email: string } | null;
};

vi.mock("@/services/supabase/server", () => ({
  getAuthenticatedUser: vi.fn(async () => mockAuthState),
}));

import { GET as previewRoute } from "@/app/api/modules/[id]/preview/route";
import { POST as exportRoute } from "@/app/api/modules/[id]/export/route";
import { GET as listExportsRoute } from "@/app/api/modules/[id]/exports/route";
import { GET as downloadRoute } from "@/app/api/exports/[id]/download/route";

const USER_A = { id: "11111111-1111-4111-8111-111111111111", email: "a@test.local" };
const USER_B = { id: "22222222-2222-4222-8222-222222222222", email: "b@test.local" };
const PROJECT_A = "33333333-3333-4333-8333-333333333333";
const MODULE_A = "55555555-5555-4555-8555-555555555555";

describe("Document Engine API Routes (P9-T6, P9-T7)", () => {
  let sharedSupabase: SupabaseClient;

  beforeEach(() => {
    sharedSupabase = createMockSupabaseClient({
      profiles: [
        {
          id: USER_A.id,
          full_name: "Guru Informatika",
          school_name: "SMAN 1 Uji",
          school_address: "Bandung",
          teacher_nip: "12345",
          principal_name: "Kepsek Uji",
          school_logo_path: null,
          subject: "Informatika",
        },
      ],
      projects: [
        {
          id: PROJECT_A,
          user_id: USER_A.id,
          name: "Proyek Ekspor",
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
          title: "Modul Ekspor Variabel",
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
            authorName: "Guru Informatika",
            schoolName: "SMAN 1 Uji",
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
    }).supabase;

    (sharedSupabase as unknown as { storage: unknown }).storage = {
      from(bucket: string) {
        return {
          async upload(path: string) {
            return { data: { path }, error: null };
          },
          async createSignedUrl(path: string) {
            return {
              data: {
                signedUrl: `https://mock-storage.local/${bucket}/${path}?signed=1`,
              },
              error: null,
            };
          },
          async download() {
            return { data: null, error: { message: "Not found" } };
          },
        };
      },
    };

    mockAuthState = { supabase: sharedSupabase, user: null };
  });

  it("menolak 401 tanpa sesi, validasi format (400), melayani preview/export/exports/download, dan mengisolasi User B (404)", async () => {
    const unauth = await previewRoute(
      new Request(`http://localhost/api/modules/${MODULE_A}/preview`),
      { params: Promise.resolve({ id: MODULE_A }) }
    );
    expect(unauth.status).toBe(401);

    mockAuthState = { supabase: sharedSupabase, user: USER_A };

    // Preview
    const previewRes = await previewRoute(
      new Request(`http://localhost/api/modules/${MODULE_A}/preview`),
      { params: Promise.resolve({ id: MODULE_A }) }
    );
    expect(previewRes.status).toBe(200);
    const previewJson = (await previewRes.json()) as {
      data: { metadata: { module_title: string }; school: { school_name: string } };
    };
    expect(previewJson.data.metadata.module_title).toBe("Modul Ekspor Variabel");
    expect(previewJson.data.school.school_name).toBe("SMAN 1 Uji");

    // Format invalid -> 400
    const badFormat = await exportRoute(
      new Request(`http://localhost/api/modules/${MODULE_A}/export`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ format: "txt" }),
      }),
      { params: Promise.resolve({ id: MODULE_A }) }
    );
    expect(badFormat.status).toBe(400);

    // Export PDF -> 201
    const exportRes = await exportRoute(
      new Request(`http://localhost/api/modules/${MODULE_A}/export`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ format: "pdf" }),
      }),
      { params: Promise.resolve({ id: MODULE_A }) }
    );
    expect(exportRes.status).toBe(201);
    const exportJson = (await exportRes.json()) as {
      data: { export_id: string; status: string; download_url: string };
    };
    expect(exportJson.data.status).toBe("completed");
    expect(exportJson.data.download_url).toContain("signed=1");

    const exportId = exportJson.data.export_id;

    // List exports -> 200
    const listRes = await listExportsRoute(
      new Request(`http://localhost/api/modules/${MODULE_A}/exports`),
      { params: Promise.resolve({ id: MODULE_A }) }
    );
    expect(listRes.status).toBe(200);
    const listJson = (await listRes.json()) as {
      data: Array<{ export_id: string }>;
    };
    expect(listJson.data).toHaveLength(1);

    // Re-download signed URL -> 200
    const dlRes = await downloadRoute(
      new Request(`http://localhost/api/exports/${exportId}/download`),
      { params: Promise.resolve({ id: exportId }) }
    );
    expect(dlRes.status).toBe(200);

    // Isolasi lintas akun: User B -> 404
    mockAuthState = { supabase: sharedSupabase, user: USER_B };
    const previewAsB = await previewRoute(
      new Request(`http://localhost/api/modules/${MODULE_A}/preview`),
      { params: Promise.resolve({ id: MODULE_A }) }
    );
    expect(previewAsB.status).toBe(404);

    const exportAsB = await exportRoute(
      new Request(`http://localhost/api/modules/${MODULE_A}/export`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ format: "docx" }),
      }),
      { params: Promise.resolve({ id: MODULE_A }) }
    );
    expect(exportAsB.status).toBe(404);

    const dlAsB = await downloadRoute(
      new Request(`http://localhost/api/exports/${exportId}/download`),
      { params: Promise.resolve({ id: exportId }) }
    );
    expect(dlAsB.status).toBe(404);
  });
});
