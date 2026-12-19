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

import { GET as listProjectsRoute, POST as createProjectRoute } from "@/app/api/projects/route";
import {
  DELETE as deleteProjectRoute,
  GET as getProjectRoute,
  PATCH as updateProjectRoute,
} from "@/app/api/projects/[id]/route";

const USER_A = { id: "11111111-1111-4111-8111-111111111111", email: "a@test.local" };
const USER_B = { id: "22222222-2222-4222-8222-222222222222", email: "b@test.local" };

describe("Projects API Routes & Ownership Isolation (P2-T10)", () => {
  let sharedSupabase: SupabaseClient;

  beforeEach(() => {
    sharedSupabase = createMockSupabaseClient({ projects: [] }).supabase;
    mockAuthState = { supabase: sharedSupabase, user: null };
  });

  it("mengembalikan 401 UNAUTHENTICATED jika pengguna belum login", async () => {
    const res = await listProjectsRoute(new Request("http://localhost/api/projects"));
    expect(res.status).toBe(401);
    const body = (await res.json()) as { success: boolean; error: { code: string } };
    expect(body.success).toBe(false);
    expect(body.error.code).toBe("UNAUTHENTICATED");
  });

  it("mengembalikan 400 VALIDATION_ERROR untuk payload tidak valid dan UUID rusak", async () => {
    mockAuthState = { supabase: sharedSupabase, user: USER_A };

    const badCreate = await createProjectRoute(
      new Request("http://localhost/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "A" }),
      })
    );
    expect(badCreate.status).toBe(400);

    const badId = await getProjectRoute(
      new Request("http://localhost/api/projects/not-a-uuid"),
      { params: Promise.resolve({ id: "not-a-uuid" }) }
    );
    expect(badId.status).toBe(400);
  });

  it("mengisolasi proyek lintas akun: User B mendapat 404 NOT_FOUND untuk proyek User A", async () => {
    mockAuthState = { supabase: sharedSupabase, user: USER_A };

    const createRes = await createProjectRoute(
      new Request("http://localhost/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Contoh API — Variabel",
          education_level: "SMA",
          phase: "E",
          grade: "X",
          subject: "Informatika",
          topic: "Variabel",
          allocation_minutes: 90,
        }),
      })
    );
    expect(createRes.status).toBe(201);
    const createdBody = (await createRes.json()) as {
      success: boolean;
      data: { id: string };
    };
    const projectId = createdBody.data.id;

    // Beralih ke User B
    mockAuthState = { supabase: sharedSupabase, user: USER_B };

    const getAsB = await getProjectRoute(
      new Request(`http://localhost/api/projects/${projectId}`),
      { params: Promise.resolve({ id: projectId }) }
    );
    expect(getAsB.status).toBe(404);

    const patchAsB = await updateProjectRoute(
      new Request(`http://localhost/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Dibajak User B" }),
      }),
      { params: Promise.resolve({ id: projectId }) }
    );
    expect(patchAsB.status).toBe(404);

    const deleteAsB = await deleteProjectRoute(
      new Request(`http://localhost/api/projects/${projectId}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: true }),
      }),
      { params: Promise.resolve({ id: projectId }) }
    );
    expect(deleteAsB.status).toBe(404);

    // Kembali ke User A: wajib konfirmasi sebelum DELETE, lalu berhasil dengan confirm: true
    mockAuthState = { supabase: sharedSupabase, user: USER_A };

    const deleteWithoutConfirm = await deleteProjectRoute(
      new Request(`http://localhost/api/projects/${projectId}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: projectId }) }
    );
    expect(deleteWithoutConfirm.status).toBe(400);

    const deleteWithConfirm = await deleteProjectRoute(
      new Request(`http://localhost/api/projects/${projectId}?confirm=true`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: projectId }) }
    );
    expect(deleteWithConfirm.status).toBe(200);
  });
});
