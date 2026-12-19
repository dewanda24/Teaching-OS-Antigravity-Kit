import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createMockSupabaseClient } from "../helpers/mock-supabase";

let mockAuthState: {
  supabase: SupabaseClient;
  user: { id: string; email: string } | null;
};

vi.mock("@/services/supabase/server", () => ({
  getAuthenticatedUser: vi.fn(async () => mockAuthState),
}));

import { POST as createModuleRoute } from "@/app/api/projects/[id]/modules/route";
import { GET as getModuleRoute } from "@/app/api/modules/[id]/route";
import { PATCH as patchSectionRoute } from "@/app/api/sections/[id]/route";
import {
  GET as listVersionsRoute,
  POST as createVersionRoute,
} from "@/app/api/modules/[id]/versions/route";
import { POST as duplicateModuleRoute } from "@/app/api/modules/[id]/duplicate/route";

const USER_A = { id: "11111111-1111-4111-8111-111111111111", email: "a@test.local" };
const USER_B = { id: "22222222-2222-4222-8222-222222222222", email: "b@test.local" };
const PROJECT_A = "33333333-3333-4333-8333-333333333333";

describe("Module Builder API Routes (P4-T8)", () => {
  let sharedSupabase: SupabaseClient;

  beforeEach(() => {
    sharedSupabase = createMockSupabaseClient({
      profiles: [],
      projects: [
        {
          id: PROJECT_A,
          user_id: USER_A.id,
          name: "Proyek API Modul A",
          education_level: "SMA",
          phase: "E",
          grade: "X",
          subject: "Informatika",
          topic: "Variabel",
          allocation_minutes: 90,
          status: "draft",
          curriculum_version_id: null,
          deleted_at: null,
          created_at: "2026-12-19T00:00:00.000Z",
          updated_at: "2026-12-19T00:00:00.000Z",
        },
      ],
      modules: [],
      module_sections: [],
      module_versions: [],
    }).supabase;
    mockAuthState = { supabase: sharedSupabase, user: null };
  });

  it("mendukung create modul 12 section, PATCH section + If-Match 409, snapshot, duplicate, dan 404 lintas akun", async () => {
    // 401 tanpa sesi
    const unauth = await createModuleRoute(
      new Request(`http://localhost/api/projects/${PROJECT_A}/modules`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Modul Variabel" }),
      }),
      { params: Promise.resolve({ id: PROJECT_A }) }
    );
    expect(unauth.status).toBe(401);

    mockAuthState = { supabase: sharedSupabase, user: USER_A };

    const createRes = await createModuleRoute(
      new Request(`http://localhost/api/projects/${PROJECT_A}/modules`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Modul Variabel Fase E" }),
      }),
      { params: Promise.resolve({ id: PROJECT_A }) }
    );
    expect(createRes.status).toBe(201);
    const created = (
      (await createRes.json()) as {
        data: {
          id: string;
          sections: Array<{
            id: string;
            section_type: string;
            updated_at: string;
          }>;
        };
      }
    ).data;
    expect(created.sections).toHaveLength(12);

    const triggerSec = created.sections.find(
      (s) => s.section_type === "trigger_questions"
    )!;

    // PATCH dengan If-Match tidak cocok -> 409 CONFLICT
    const conflictRes = await patchSectionRoute(
      new Request(`http://localhost/api/sections/${triggerSec.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "If-Match": "2021-01-01T00:00:00.000Z",
        },
        body: JSON.stringify({
          content: {
            format: "structured",
            data: { questions: ["Mengapa program butuh variabel?"] },
          },
        }),
      }),
      { params: Promise.resolve({ id: triggerSec.id }) }
    );
    expect(conflictRes.status).toBe(409);

    // PATCH dengan If-Match cocok -> 200 OK
    const okPatchRes = await patchSectionRoute(
      new Request(`http://localhost/api/sections/${triggerSec.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "If-Match": triggerSec.updated_at,
        },
        body: JSON.stringify({
          content: {
            format: "structured",
            data: { questions: ["Mengapa program butuh variabel?"] },
          },
        }),
      }),
      { params: Promise.resolve({ id: triggerSec.id }) }
    );
    expect(okPatchRes.status).toBe(200);

    // Simpan snapshot versi & ambil daftar versi
    const snapRes = await createVersionRoute(
      new Request(`http://localhost/api/modules/${created.id}/versions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: "Baseline v1" }),
      }),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(snapRes.status).toBe(201);

    const listVerRes = await listVersionsRoute(
      new Request(`http://localhost/api/modules/${created.id}/versions`),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(listVerRes.status).toBe(200);

    // Duplikasi modul
    const dupRes = await duplicateModuleRoute(
      new Request(`http://localhost/api/modules/${created.id}/duplicate`, {
        method: "POST",
      }),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(dupRes.status).toBe(201);

    // Isolasi lintas akun: User B -> 404
    mockAuthState = { supabase: sharedSupabase, user: USER_B };
    const getAsB = await getModuleRoute(
      new Request(`http://localhost/api/modules/${created.id}`),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(getAsB.status).toBe(404);
  });
});
