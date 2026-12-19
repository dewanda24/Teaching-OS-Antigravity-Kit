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

import {
  DELETE as deleteOutcomeRoute,
  PATCH as patchOutcomeRoute,
} from "@/app/api/outcomes/[id]/route";
import {
  GET as listObjectivesRoute,
  POST as createObjectiveRoute,
} from "@/app/api/projects/[id]/objectives/route";
import { PUT as reorderObjectivesRoute } from "@/app/api/projects/[id]/objectives/order/route";
import { DELETE as deleteObjectiveRoute } from "@/app/api/objectives/[id]/route";
import { POST as createPathwayRoute } from "@/app/api/projects/[id]/pathways/route";
import { PUT as replacePathwayItemsRoute } from "@/app/api/pathways/[id]/items/route";

const USER_A = { id: "11111111-1111-4111-8111-111111111111", email: "a@test.local" };
const USER_B = { id: "22222222-2222-4222-8222-222222222222", email: "b@test.local" };
const PROJECT_A = "33333333-3333-4333-8333-333333333333";
const OFFICIAL_VERSION_ID = "55555555-5555-4555-8555-555555555555";
const OFFICIAL_OUTCOME_ID = "66666666-6666-4666-8666-666666666666";

describe("Curriculum Hub API Routes (P3-T9)", () => {
  let sharedSupabase: SupabaseClient;

  beforeEach(() => {
    sharedSupabase = createMockSupabaseClient({
      projects: [
        {
          id: PROJECT_A,
          user_id: USER_A.id,
          name: "Contoh API Proyek A",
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
      ],
      curriculum_versions: [
        {
          id: OFFICIAL_VERSION_ID,
          name: "Kurikulum Resmi Test",
          version: "v1",
          effective_year: 2025,
          source_name: "Sumber Resmi",
          source_url: null,
          created_by: null,
          created_at: "2026-12-19T00:00:00.000Z",
          updated_at: "2026-12-19T00:00:00.000Z",
        },
      ],
      learning_outcomes: [
        {
          id: OFFICIAL_OUTCOME_ID,
          curriculum_version_id: OFFICIAL_VERSION_ID,
          subject: "Informatika",
          phase: "E",
          element: "Berpikir Komputasional",
          description: "Teks CP resmi untuk uji API read-only.",
          source_reference: "2.1",
          created_at: "2026-12-19T00:00:00.000Z",
          updated_at: "2026-12-19T00:00:00.000Z",
        },
      ],
      learning_objectives: [],
      learning_pathways: [],
      learning_pathway_items: [],
    }).supabase;
    mockAuthState = { supabase: sharedSupabase, user: null };
  });

  it("menolak request tanpa sesi dengan 401 dan menolak ubah/hapus CP resmi dengan 403", async () => {
    const unauth = await listObjectivesRoute(
      new Request(`http://localhost/api/projects/${PROJECT_A}/objectives`),
      { params: Promise.resolve({ id: PROJECT_A }) }
    );
    expect(unauth.status).toBe(401);

    mockAuthState = { supabase: sharedSupabase, user: USER_A };

    const patchOfficial = await patchOutcomeRoute(
      new Request(`http://localhost/api/outcomes/${OFFICIAL_OUTCOME_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: "Mencoba ubah teks CP resmi" }),
      }),
      { params: Promise.resolve({ id: OFFICIAL_OUTCOME_ID }) }
    );
    expect(patchOfficial.status).toBe(403);

    const deleteOfficial = await deleteOutcomeRoute(
      new Request(`http://localhost/api/outcomes/${OFFICIAL_OUTCOME_ID}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: OFFICIAL_OUTCOME_ID }) }
    );
    expect(deleteOfficial.status).toBe(403);
  });

  it("mendukung alur lengkap TP + reorder + ATP via API dan menolak akses lintas akun (404)", async () => {
    mockAuthState = { supabase: sharedSupabase, user: USER_A };

    const createTp1 = await createObjectiveRoute(
      new Request(`http://localhost/api/projects/${PROJECT_A}/objectives`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          learning_outcome_id: OFFICIAL_OUTCOME_ID,
          code: "TP-1",
          description: "Peserta didik mampu menjelaskan konsep variabel.",
        }),
      }),
      { params: Promise.resolve({ id: PROJECT_A }) }
    );
    expect(createTp1.status).toBe(201);
    const tp1 = ((await createTp1.json()) as { data: { id: string } }).data;

    const createTp2 = await createObjectiveRoute(
      new Request(`http://localhost/api/projects/${PROJECT_A}/objectives`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          learning_outcome_id: OFFICIAL_OUTCOME_ID,
          code: "TP-2",
          description:
            "Peserta didik mampu mengidentifikasi variabel dalam program sederhana.",
        }),
      }),
      { params: Promise.resolve({ id: PROJECT_A }) }
    );
    expect(createTp2.status).toBe(201);
    const tp2 = ((await createTp2.json()) as { data: { id: string } }).data;

    // Reorder memakai array mentah (sesuai API-CONTRACTS §4.2)
    const reorderRes = await reorderObjectivesRoute(
      new Request(
        `http://localhost/api/projects/${PROJECT_A}/objectives/order`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify([tp2.id, tp1.id]),
        }
      ),
      { params: Promise.resolve({ id: PROJECT_A }) }
    );
    expect(reorderRes.status).toBe(200);

    // Buat ATP & isi urutan TP
    const createAtpRes = await createPathwayRoute(
      new Request(`http://localhost/api/projects/${PROJECT_A}/pathways`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "ATP Variabel" }),
      }),
      { params: Promise.resolve({ id: PROJECT_A }) }
    );
    expect(createAtpRes.status).toBe(201);
    const atp = ((await createAtpRes.json()) as { data: { id: string } }).data;

    const putItemsRes = await replacePathwayItemsRoute(
      new Request(`http://localhost/api/pathways/${atp.id}/items`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ objective_ids: [tp1.id, tp2.id] }),
      }),
      { params: Promise.resolve({ id: atp.id }) }
    );
    expect(putItemsRes.status).toBe(200);

    // User B tidak boleh akses TP atau ATP milik User A
    mockAuthState = { supabase: sharedSupabase, user: USER_B };

    const listAsB = await listObjectivesRoute(
      new Request(`http://localhost/api/projects/${PROJECT_A}/objectives`),
      { params: Promise.resolve({ id: PROJECT_A }) }
    );
    expect(listAsB.status).toBe(404);

    const deleteTpAsB = await deleteObjectiveRoute(
      new Request(`http://localhost/api/objectives/${tp1.id}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: tp1.id }) }
    );
    expect(deleteTpAsB.status).toBe(404);
  });
});
