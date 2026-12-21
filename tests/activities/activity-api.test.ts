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
  GET as listActivitiesRoute,
  POST as createActivityRoute,
} from "@/app/api/modules/[id]/activities/route";
import { PUT as reorderActivitiesRoute } from "@/app/api/modules/[id]/activities/order/route";
import {
  DELETE as deleteActivityRoute,
  PATCH as patchActivityRoute,
} from "@/app/api/activities/[id]/route";
import { PUT as mapActivityObjectivesRoute } from "@/app/api/activities/[id]/objectives/route";

const USER_A = { id: "11111111-1111-4111-8111-111111111111", email: "a@test.local" };
const USER_B = { id: "22222222-2222-4222-8222-222222222222", email: "b@test.local" };
const PROJECT_A = "33333333-3333-4333-8333-333333333333";
const MODULE_A = "55555555-5555-4555-8555-555555555555";
const TP_A1 = "66666666-6666-4666-8666-666666666666";

describe("Learning Designer API Routes (P6-T5)", () => {
  let sharedSupabase: SupabaseClient;

  beforeEach(() => {
    sharedSupabase = createMockSupabaseClient({
      projects: [
        {
          id: PROJECT_A,
          user_id: USER_A.id,
          name: "Proyek API Aktivitas",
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
      ],
      modules: [
        {
          id: MODULE_A,
          project_id: PROJECT_A,
          title: "Modul API",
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
      ],
      activities: [],
      activity_objectives: [],
    }).supabase;
    mockAuthState = { supabase: sharedSupabase, user: null };
  });

  it("menolak request tanpa sesi dengan 401 dan mendukung alur lengkap CRUD + reorder + mapping TP + 404 lintas akun", async () => {
    const unauth = await listActivitiesRoute(
      new Request(`http://localhost/api/modules/${MODULE_A}/activities`),
      { params: Promise.resolve({ id: MODULE_A }) }
    );
    expect(unauth.status).toBe(401);

    mockAuthState = { supabase: sharedSupabase, user: USER_A };

    const badCreate = await createActivityRoute(
      new Request(`http://localhost/api/modules/${MODULE_A}/activities`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "A" }),
      }),
      { params: Promise.resolve({ id: MODULE_A }) }
    );
    expect(badCreate.status).toBe(400);

    const createRes1 = await createActivityRoute(
      new Request(`http://localhost/api/modules/${MODULE_A}/activities`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Pendahuluan Variabel",
          instructions: "Apersepsi menggunakan kotak berlabel.",
          stage: "opening",
          duration_minutes: 15,
        }),
      }),
      { params: Promise.resolve({ id: MODULE_A }) }
    );
    expect(createRes1.status).toBe(201);
    const act1 = ((await createRes1.json()) as { data: { id: string } }).data;

    const createRes2 = await createActivityRoute(
      new Request(`http://localhost/api/modules/${MODULE_A}/activities`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Latihan Inti Variabel",
          instructions: "Identifikasi variabel pada potongan pseudocode.",
          stage: "core",
          duration_minutes: 60,
        }),
      }),
      { params: Promise.resolve({ id: MODULE_A }) }
    );
    expect(createRes2.status).toBe(201);
    const act2 = ((await createRes2.json()) as { data: { id: string } }).data;

    // Reorder memakai array mentah
    const reorderRes = await reorderActivitiesRoute(
      new Request(`http://localhost/api/modules/${MODULE_A}/activities/order`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify([act2.id, act1.id]),
      }),
      { params: Promise.resolve({ id: MODULE_A }) }
    );
    expect(reorderRes.status).toBe(200);

    // Mapping TP
    const mapRes = await mapActivityObjectivesRoute(
      new Request(`http://localhost/api/activities/${act2.id}/objectives`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ objective_ids: [TP_A1] }),
      }),
      { params: Promise.resolve({ id: act2.id }) }
    );
    expect(mapRes.status).toBe(200);

    // Update durasi
    const patchRes = await patchActivityRoute(
      new Request(`http://localhost/api/activities/${act2.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ duration_minutes: 75 }),
      }),
      { params: Promise.resolve({ id: act2.id }) }
    );
    expect(patchRes.status).toBe(200);

    // Isolasi lintas akun: User B mendapat 404
    mockAuthState = { supabase: sharedSupabase, user: USER_B };
    const listAsB = await listActivitiesRoute(
      new Request(`http://localhost/api/modules/${MODULE_A}/activities`),
      { params: Promise.resolve({ id: MODULE_A }) }
    );
    expect(listAsB.status).toBe(404);

    const deleteAsB = await deleteActivityRoute(
      new Request(`http://localhost/api/activities/${act1.id}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: act1.id }) }
    );
    expect(deleteAsB.status).toBe(404);

    // Hapus oleh User A berhasil
    mockAuthState = { supabase: sharedSupabase, user: USER_A };
    const deleteAsA = await deleteActivityRoute(
      new Request(`http://localhost/api/activities/${act1.id}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: act1.id }) }
    );
    expect(deleteAsA.status).toBe(200);
  });
});
