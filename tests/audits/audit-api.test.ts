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

import { POST as runAuditRoute } from "@/app/api/modules/[id]/audit/route";
import { GET as listAuditsRoute } from "@/app/api/modules/[id]/audits/route";
import { PATCH as patchFindingRoute } from "@/app/api/audits/[id]/findings/[index]/route";

const USER_A = { id: "11111111-1111-4111-8111-111111111111", email: "a@test.local" };
const USER_B = { id: "22222222-2222-4222-8222-222222222222", email: "b@test.local" };
const PROJECT_A = "33333333-3333-4333-8333-333333333333";
const MODULE_A = "55555555-5555-4555-8555-555555555555";
const SEC_GEN_ID = "55555555-5555-4555-8555-555555555501";
const SEC_TP_ID = "55555555-5555-4555-8555-555555555502";
const TP_A1 = "66666666-6666-4666-8666-666666666666";

describe("Module Auditor API Routes (P8-T3, P8-T5)", () => {
  let sharedSupabase: SupabaseClient;

  beforeEach(() => {
    sharedSupabase = createMockSupabaseClient(
      {
        projects: [
          {
            id: PROJECT_A,
            user_id: USER_A.id,
            name: "Proyek Audit Variabel",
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
            title: "Modul Audit",
            status: "draft",
            version_number: 1,
            deleted_at: null,
            created_at: "2026-12-21T00:00:00.000Z",
            updated_at: "2026-12-21T00:00:00.000Z",
          },
        ],
        module_sections: [
          {
            id: SEC_GEN_ID,
            module_id: MODULE_A,
            section_type: "general_information",
            title: "Informasi Umum",
            content: createDefaultSectionContent("general_information", {
              authorName: "Pak Andi",
              schoolName: "SMAN 1",
              educationLevel: "SMA",
              phase: "E",
              grade: "X",
              subject: "Informatika",
              topic: "Variabel",
              allocationMinutes: 90,
            }),
            sequence_number: 1,
            status: "draft",
            created_at: "2026-12-21T00:00:00.000Z",
            updated_at: "2026-12-21T00:00:00.000Z",
          },
          {
            id: SEC_TP_ID,
            module_id: MODULE_A,
            section_type: "learning_objectives",
            title: "Tujuan Pembelajaran",
            content: createDefaultSectionContent("learning_objectives"),
            sequence_number: 4,
            status: "empty",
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
        assessments: [],
        assessment_items: [],
        assessment_objectives: [],
        rubrics: [],
        audits: [],
      },
      { currentUserId: USER_A.id }
    ).supabase;

    mockAuthState = { supabase: sharedSupabase, user: null };
  });

  it("menolak unauthenticated (401), menjalankan POST audit & GET riwayat, mengubah status temuan (PATCH), serta mengisolasi User B (404)", async () => {
    const unauth = await runAuditRoute(
      new Request(`http://localhost/api/modules/${MODULE_A}/audit`, {
        method: "POST",
      }),
      { params: Promise.resolve({ id: MODULE_A }) }
    );
    expect(unauth.status).toBe(401);

    mockAuthState = { supabase: sharedSupabase, user: USER_A };

    // POST /api/modules/[id]/audit
    const auditRes = await runAuditRoute(
      new Request(`http://localhost/api/modules/${MODULE_A}/audit`, {
        method: "POST",
      }),
      { params: Promise.resolve({ id: MODULE_A }) }
    );
    expect(auditRes.status).toBe(201);
    const auditPayload = (await auditRes.json()) as {
      success: boolean;
      data: {
        audit_id: string;
        status: string;
        summary: string;
        findings: Array<{ rule_id: string; status: string }>;
      };
    };
    expect(auditPayload.success).toBe(true);
    expect(auditPayload.data.status).toBe("completed");
    expect(auditPayload.data.summary.length).toBeGreaterThan(10);
    // Minimal menemukan RULE-002 (section kosong), RULE-003 (TP tanpa aktivitas), RULE-004 (TP tanpa asesmen), RULE-006 (belum ada asesmen)
    const ruleIds = auditPayload.data.findings.map((f) => f.rule_id);
    expect(ruleIds).toContain("RULE-002");
    expect(ruleIds).toContain("RULE-003");
    expect(ruleIds).toContain("RULE-004");
    expect(ruleIds).toContain("RULE-006");

    const auditId = auditPayload.data.audit_id;

    // GET /api/modules/[id]/audits
    const listRes = await listAuditsRoute(
      new Request(`http://localhost/api/modules/${MODULE_A}/audits?limit=10`),
      { params: Promise.resolve({ id: MODULE_A }) }
    );
    expect(listRes.status).toBe(200);
    const listPayload = (await listRes.json()) as {
      data: Array<{ audit_id: string }>;
    };
    expect(listPayload.data).toHaveLength(1);
    expect(listPayload.data[0].audit_id).toBe(auditId);

    // Validasi index negatif / bukan angka -> 400
    const badIndexRes = await patchFindingRoute(
      new Request(`http://localhost/api/audits/${auditId}/findings/abc`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "resolved" }),
      }),
      { params: Promise.resolve({ id: auditId, index: "abc" }) }
    );
    expect(badIndexRes.status).toBe(400);

    // Index di luar jangkauan -> 404
    const outOfRangeRes = await patchFindingRoute(
      new Request(`http://localhost/api/audits/${auditId}/findings/99`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "resolved" }),
      }),
      { params: Promise.resolve({ id: auditId, index: "99" }) }
    );
    expect(outOfRangeRes.status).toBe(404);

    // PATCH temuan indeks 0 menjadi resolved -> 200
    const patchRes = await patchFindingRoute(
      new Request(`http://localhost/api/audits/${auditId}/findings/0`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "resolved" }),
      }),
      { params: Promise.resolve({ id: auditId, index: "0" }) }
    );
    expect(patchRes.status).toBe(200);
    const patchPayload = (await patchRes.json()) as {
      data: { finding: { status: string }; updated_index: number };
    };
    expect(patchPayload.data.updated_index).toBe(0);
    expect(patchPayload.data.finding.status).toBe("resolved");

    // Isolasi lintas akun: User B mendapat 404
    mockAuthState = { supabase: sharedSupabase, user: USER_B };
    const runAsB = await runAuditRoute(
      new Request(`http://localhost/api/modules/${MODULE_A}/audit`, {
        method: "POST",
      }),
      { params: Promise.resolve({ id: MODULE_A }) }
    );
    expect(runAsB.status).toBe(404);

    const listAsB = await listAuditsRoute(
      new Request(`http://localhost/api/modules/${MODULE_A}/audits`),
      { params: Promise.resolve({ id: MODULE_A }) }
    );
    expect(listAsB.status).toBe(404);

    const patchAsB = await patchFindingRoute(
      new Request(`http://localhost/api/audits/${auditId}/findings/0`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "dismissed" }),
      }),
      { params: Promise.resolve({ id: auditId, index: "0" }) }
    );
    expect(patchAsB.status).toBe(404);
  });
});
