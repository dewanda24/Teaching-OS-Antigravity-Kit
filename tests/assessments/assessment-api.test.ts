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
  GET as listAssessmentsRoute,
  POST as createAssessmentRoute,
} from "@/app/api/modules/[id]/assessments/route";
import {
  DELETE as deleteAssessmentRoute,
  PATCH as patchAssessmentRoute,
} from "@/app/api/assessments/[id]/route";
import { POST as createItemRoute } from "@/app/api/assessments/[id]/items/route";
import {
  DELETE as deleteItemRoute,
  PATCH as patchItemRoute,
} from "@/app/api/items/[id]/route";
import { PUT as mapItemObjectivesRoute } from "@/app/api/items/[id]/objectives/route";
import { PUT as upsertRubricRoute } from "@/app/api/assessments/[id]/rubric/route";
import { POST as approveGenerationRoute } from "@/app/api/ai/generations/[id]/approve/route";

const USER_A = { id: "11111111-1111-4111-8111-111111111111", email: "a@test.local" };
const USER_B = { id: "22222222-2222-4222-8222-222222222222", email: "b@test.local" };
const PROJECT_A = "33333333-3333-4333-8333-333333333333";
const MODULE_A = "55555555-5555-4555-8555-555555555555";
const TP_A1 = "66666666-6666-4666-8666-666666666666";
const GEN_AI_ITEMS = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

describe("Assessment Lab API Routes (P7-T7)", () => {
  let sharedSupabase: SupabaseClient;

  beforeEach(() => {
    sharedSupabase = createMockSupabaseClient(
      {
        projects: [
          {
            id: PROJECT_A,
            user_id: USER_A.id,
            name: "Proyek API Asesmen",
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
            title: "Modul API Asesmen",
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
        assessments: [],
        assessment_items: [],
        assessment_objectives: [],
        rubrics: [],
        ai_generations: [
          {
            id: GEN_AI_ITEMS,
            user_id: USER_A.id,
            project_id: PROJECT_A,
            module_id: MODULE_A,
            target_section_id: null,
            generation_type: "assessment_items",
            provider: "gemini",
            model: "gemini-2.5-flash",
            prompt_version: "assessment_items.v1",
            input_data: { generation_type: "assessment_items" },
            output_data: {
              items: [
                {
                  question_type: "multiple_choice",
                  question: "Tipe data untuk menyimpan teks adalah...",
                  options: ["String", "Integer", "Boolean"],
                  answer_key: "String",
                  explanation: "String menyimpan rangkaian karakter.",
                  score: 15,
                  tp_codes: ["TP-E.1"],
                },
              ],
              rationale: "Evaluasi dasar tipe data.",
              assumptions: [],
            },
            validation_status: "valid",
            approval_status: "pending",
            error_message: null,
            token_usage: null,
            created_at: "2026-12-21T00:00:00.000Z",
          },
        ],
      },
      { currentUserId: USER_A.id }
    ).supabase;

    mockAuthState = { supabase: sharedSupabase, user: null };
  });

  it("menolak unauthenticated (401), memvalidasi input (400), menjalankan alur CRUD lengkap + AI approve, dan menolak lintas akun (404)", async () => {
    // 401 tanpa sesi
    const unauth = await listAssessmentsRoute(
      new Request(`http://localhost/api/modules/${MODULE_A}/assessments`),
      { params: Promise.resolve({ id: MODULE_A }) }
    );
    expect(unauth.status).toBe(401);

    mockAuthState = { supabase: sharedSupabase, user: USER_A };

    // 400 payload tidak valid
    const badAssessment = await createAssessmentRoute(
      new Request(`http://localhost/api/modules/${MODULE_A}/assessments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "A", assessment_type: "invalid" }),
      }),
      { params: Promise.resolve({ id: MODULE_A }) }
    );
    expect(badAssessment.status).toBe(400);

    // 201 buat asesmen
    const createdRes = await createAssessmentRoute(
      new Request(`http://localhost/api/modules/${MODULE_A}/assessments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Kuis Variabel",
          assessment_type: "formative",
        }),
      }),
      { params: Promise.resolve({ id: MODULE_A }) }
    );
    expect(createdRes.status).toBe(201);
    const assessment = ((await createdRes.json()) as { data: { id: string } }).data;

    // 200 update asesmen
    const patchRes = await patchAssessmentRoute(
      new Request(`http://localhost/api/assessments/${assessment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Kuis Variabel Revisi" }),
      }),
      { params: Promise.resolve({ id: assessment.id }) }
    );
    expect(patchRes.status).toBe(200);

    // 400 soal PG kurang dari 2 opsi
    const badItem = await createItemRoute(
      new Request(`http://localhost/api/assessments/${assessment.id}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question_type: "multiple_choice",
          question: "Manakah yang merupakan variabel?",
          options: ["A"],
          answer_key: "A",
          explanation: "Kurang opsi.",
          score: 10,
        }),
      }),
      { params: Promise.resolve({ id: assessment.id }) }
    );
    expect(badItem.status).toBe(400);

    // 201 buat butir soal
    const itemRes = await createItemRoute(
      new Request(`http://localhost/api/assessments/${assessment.id}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question_type: "multiple_choice",
          question: "Manakah contoh variabel bertipe integer?",
          options: ["umur = 15", "nama = 'Budi'"],
          answer_key: "umur = 15",
          explanation: "15 adalah bilangan bulat.",
          score: 20,
        }),
      }),
      { params: Promise.resolve({ id: assessment.id }) }
    );
    expect(itemRes.status).toBe(201);
    const item = ((await itemRes.json()) as { data: { id: string } }).data;

    // 200 update butir soal
    const patchItemRes = await patchItemRoute(
      new Request(`http://localhost/api/items/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ score: 25, approval_status: "approved" }),
      }),
      { params: Promise.resolve({ id: item.id }) }
    );
    expect(patchItemRes.status).toBe(200);

    // 200 mapping TP (mendukung array mentah)
    const mapRes = await mapItemObjectivesRoute(
      new Request(`http://localhost/api/items/${item.id}/objectives`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify([TP_A1]),
      }),
      { params: Promise.resolve({ id: item.id }) }
    );
    expect(mapRes.status).toBe(200);

    // 200 upsert rubrik
    const rubricRes = await upsertRubricRoute(
      new Request(`http://localhost/api/assessments/${assessment.id}/rubric`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Rubrik Kuis Variabel",
          criteria: [
            {
              name: "Pemahaman",
              levels: [{ label: "Mahir", descriptor: "Tepat", score: 4 }],
            },
          ],
        }),
      }),
      { params: Promise.resolve({ id: assessment.id }) }
    );
    expect(rubricRes.status).toBe(200);

    // 200 approve generasi AI soal dengan target_assessment_id
    const approveRes = await approveGenerationRoute(
      new Request(`http://localhost/api/ai/generations/${GEN_AI_ITEMS}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target_assessment_id: assessment.id }),
      }),
      { params: Promise.resolve({ id: GEN_AI_ITEMS }) }
    );
    expect(approveRes.status).toBe(200);
    const approveJson = (await approveRes.json()) as {
      data: { applied_item_ids: string[] };
    };
    expect(approveJson.data.applied_item_ids).toHaveLength(1);

    // 200 list mengembalikan total skor 25 + 15 = 40
    const listRes = await listAssessmentsRoute(
      new Request(`http://localhost/api/modules/${MODULE_A}/assessments`),
      { params: Promise.resolve({ id: MODULE_A }) }
    );
    expect(listRes.status).toBe(200);
    const listJson = (await listRes.json()) as {
      data: { assessments: Array<{ total_score: number; items: unknown[] }> };
    };
    expect(listJson.data.assessments[0].total_score).toBe(40);
    expect(listJson.data.assessments[0].items).toHaveLength(2);

    // Isolasi lintas akun: User B mendapat 404
    mockAuthState = { supabase: sharedSupabase, user: USER_B };
    const listAsB = await listAssessmentsRoute(
      new Request(`http://localhost/api/modules/${MODULE_A}/assessments`),
      { params: Promise.resolve({ id: MODULE_A }) }
    );
    expect(listAsB.status).toBe(404);

    const deleteItemAsB = await deleteItemRoute(
      new Request(`http://localhost/api/items/${item.id}`, { method: "DELETE" }),
      { params: Promise.resolve({ id: item.id }) }
    );
    expect(deleteItemAsB.status).toBe(404);

    const deleteAsB = await deleteAssessmentRoute(
      new Request(`http://localhost/api/assessments/${assessment.id}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: assessment.id }) }
    );
    expect(deleteAsB.status).toBe(404);

    // Hapus oleh User A berhasil
    mockAuthState = { supabase: sharedSupabase, user: USER_A };
    const deleteItemAsA = await deleteItemRoute(
      new Request(`http://localhost/api/items/${item.id}`, { method: "DELETE" }),
      { params: Promise.resolve({ id: item.id }) }
    );
    expect(deleteItemAsA.status).toBe(200);

    const deleteAsA = await deleteAssessmentRoute(
      new Request(`http://localhost/api/assessments/${assessment.id}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: assessment.id }) }
    );
    expect(deleteAsA.status).toBe(200);
  });
});
