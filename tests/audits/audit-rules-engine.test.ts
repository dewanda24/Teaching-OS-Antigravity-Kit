import { describe, expect, it } from "vitest";
import { createDefaultSectionContent } from "@/schemas/module";
import {
  evaluateRule001,
  evaluateRule002,
  evaluateRule003,
  evaluateRule004,
  evaluateRule005,
  evaluateRule006,
  evaluateRule007,
  runRuleBasedAuditEngine,
  type AuditEngineInput,
} from "@/services/audits/rules.engine";

const PROJECT_ID = "33333333-3333-4333-8333-333333333333";
const MODULE_ID = "55555555-5555-4555-8555-555555555555";
const SEC_GEN_ID = "55555555-5555-4555-8555-555555555501";
const SEC_TP_ID = "55555555-5555-4555-8555-555555555502";
const TP_1_ID = "66666666-6666-4666-8666-666666666661";
const TP_2_ID = "66666666-6666-4666-8666-666666666662";
const ACT_1_ID = "77777777-7777-4777-8777-777777777771";
const ACT_2_ID = "77777777-7777-4777-8777-777777777772";
const ASM_1_ID = "88888888-8888-4888-8888-888888888881";
const ITEM_1_ID = "99999999-9999-4999-8999-999999999991";

function createCleanAuditInput(): AuditEngineInput {
  return {
    project: {
      id: PROJECT_ID,
      name: "Variabel Informatika SMA",
      education_level: "SMA",
      phase: "E",
      grade: "X",
      subject: "Informatika",
      topic: "Variabel dan Tipe Data",
      allocation_minutes: 90,
    },
    module: {
      id: MODULE_ID,
      title: "Modul Ajar Variabel",
      sections: [
        {
          id: SEC_GEN_ID,
          section_type: "general_information",
          title: "Informasi Umum",
          status: "approved",
          content: createDefaultSectionContent("general_information", {
            authorName: "Ibu Rina",
            schoolName: "SMA Negeri 1 Contoh",
            educationLevel: "SMA",
            phase: "E",
            grade: "X",
            subject: "Informatika",
            topic: "Variabel dan Tipe Data",
            allocationMinutes: 90,
          }),
        },
        {
          id: SEC_TP_ID,
          section_type: "learning_objectives",
          title: "Tujuan Pembelajaran",
          status: "approved",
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
                      text: "Peserta didik mampu menjelaskan konsep variabel dan tipe data.",
                    },
                  ],
                },
              ],
            },
          },
        },
      ],
    },
    objectives: [
      {
        id: TP_1_ID,
        code: "TP-E.1",
        description: "Menjelaskan konsep variabel dalam program sederhana.",
      },
      {
        id: TP_2_ID,
        code: "TP-E.2",
        description: "Mengidentifikasi tipe data bilangan bulat, teks, dan boolean.",
      },
    ],
    activities: [
      {
        id: ACT_1_ID,
        title: "Eksplorasi Kotak Variabel",
        instructions:
          "Guru memandu peserta didik menuliskan nama variabel dan nilainya pada kartu aktivitas kelompok.",
        duration_minutes: 45,
        stage: "core",
        objective_ids: [TP_1_ID],
      },
      {
        id: ACT_2_ID,
        title: "Klasifikasi Tipe Data",
        instructions:
          "Peserta didik mengelompokkan contoh nilai data dari studi kasus aplikasi kasir ke dalam tipe data yang sesuai.",
        duration_minutes: 45,
        stage: "core",
        objective_ids: [TP_2_ID],
      },
    ],
    assessments: [
      {
        id: ASM_1_ID,
        title: "Kuis Formatif Variabel",
        assessment_type: "formative",
        description: "Evaluasi pemahaman konsep variabel dan tipe data dasar.",
        items: [
          {
            id: ITEM_1_ID,
            question: "Manakah deklarasi variabel yang valid?",
            score: 50,
            objective_ids: [TP_1_ID, TP_2_ID],
          },
        ],
        rubric: null,
      },
    ],
  };
}

describe("Module Auditor Rule Engine — RULE-001 s/d RULE-007 (P8-T2)", () => {
  it("lolos tanpa temuan ketika seluruh 7 aturan terpenuhi", () => {
    const result = runRuleBasedAuditEngine(createCleanAuditInput());
    expect(result.findings).toHaveLength(0);
    expect(result.counts).toEqual({ error: 0, warning: 0, info: 0, total: 0 });
    expect(result.summary).toContain("tanpa temuan");
  });

  it("RULE-001: mendeteksi identitas pembelajaran yang kosong atau belum lengkap", () => {
    const input = createCleanAuditInput();
    input.module.sections[0] = {
      ...input.module.sections[0],
      status: "empty",
      content: createDefaultSectionContent("general_information", {
        topic: "",
        authorName: "",
        schoolName: "",
      }),
    };

    const findings = evaluateRule001(input);
    expect(findings).toHaveLength(1);
    expect(findings[0].rule_id).toBe("RULE-001");
    expect(findings[0].severity).toBe("error");
    expect(findings[0].component).toBe("module_section");
    expect(findings[0].component_id).toBe(SEC_GEN_ID);
  });

  it("RULE-002: mendeteksi modul tanpa Tujuan Pembelajaran (error) dan section TP kosong (warning)", () => {
    const noObjectives = createCleanAuditInput();
    noObjectives.objectives = [];
    const findingsNoTp = evaluateRule002(noObjectives);
    expect(findingsNoTp).toHaveLength(1);
    expect(findingsNoTp[0].rule_id).toBe("RULE-002");
    expect(findingsNoTp[0].severity).toBe("error");
    expect(findingsNoTp[0].component).toBe("project");

    const emptySection = createCleanAuditInput();
    emptySection.module.sections[1] = {
      ...emptySection.module.sections[1],
      status: "empty",
      content: createDefaultSectionContent("learning_objectives"),
    };
    const findingsEmptySec = evaluateRule002(emptySection);
    expect(findingsEmptySec).toHaveLength(1);
    expect(findingsEmptySec[0].rule_id).toBe("RULE-002");
    expect(findingsEmptySec[0].severity).toBe("warning");
    expect(findingsEmptySec[0].component_id).toBe(SEC_TP_ID);
  });

  it("RULE-003: mendeteksi TP yang belum memiliki aktivitas pembelajaran terkait", () => {
    const input = createCleanAuditInput();
    input.activities[1].objective_ids = []; // TP_2 tidak terpetakan ke aktivitas

    const findings = evaluateRule003(input);
    expect(findings).toHaveLength(1);
    expect(findings[0].rule_id).toBe("RULE-003");
    expect(findings[0].severity).toBe("warning");
    expect(findings[0].component).toBe("learning_objective");
    expect(findings[0].component_id).toBe(TP_2_ID);
    expect(findings[0].message).toContain("TP-E.2");
  });

  it("RULE-004: mendeteksi TP yang belum memiliki asesmen terkait", () => {
    const input = createCleanAuditInput();
    input.assessments[0].items[0].objective_ids = [TP_1_ID]; // TP_2 belum diukur soal

    const findings = evaluateRule004(input);
    expect(findings).toHaveLength(1);
    expect(findings[0].rule_id).toBe("RULE-004");
    expect(findings[0].severity).toBe("warning");
    expect(findings[0].component).toBe("learning_objective");
    expect(findings[0].component_id).toBe(TP_2_ID);
    expect(findings[0].message).toContain("TP-E.2");
  });

  it("RULE-005: memberi peringatan ketika total durasi aktivitas melebihi alokasi waktu proyek", () => {
    const input = createCleanAuditInput();
    input.activities[0].duration_minutes = 60;
    input.activities[1].duration_minutes = 50; // total 110 > 90

    const findings = evaluateRule005(input);
    expect(findings).toHaveLength(1);
    expect(findings[0].rule_id).toBe("RULE-005");
    expect(findings[0].severity).toBe("warning");
    expect(findings[0].category).toBe("time_allocation");
    expect(findings[0].message).toContain("110 menit");
    expect(findings[0].message).toContain("90 menit");
  });

  it("RULE-006: mendeteksi modul tanpa asesmen atau asesmen tanpa instrumen/deskripsi memadai", () => {
    const noAssessments = createCleanAuditInput();
    noAssessments.assessments = [];
    const findingsNone = evaluateRule006(noAssessments);
    expect(findingsNone).toHaveLength(1);
    expect(findingsNone[0].rule_id).toBe("RULE-006");
    expect(findingsNone[0].severity).toBe("warning");

    const emptyAssessment = createCleanAuditInput();
    emptyAssessment.assessments = [
      {
        id: ASM_1_ID,
        title: "Asesmen Kosong",
        assessment_type: "summative",
        description: "Singkat",
        items: [],
        rubric: null,
      },
    ];
    const findingsEmpty = evaluateRule006(emptyAssessment);
    expect(findingsEmpty).toHaveLength(1);
    expect(findingsEmpty[0].rule_id).toBe("RULE-006");
    expect(findingsEmpty[0].severity).toBe("error");
    expect(findingsEmpty[0].component_id).toBe(ASM_1_ID);
  });

  it("RULE-007: mendeteksi aktivitas dengan instruksi kosong atau terlalu singkat", () => {
    const input = createCleanAuditInput();
    input.activities[0].instructions = "Kerjakan tugas."; // < 20 karakter

    const findings = evaluateRule007(input);
    expect(findings).toHaveLength(1);
    expect(findings[0].rule_id).toBe("RULE-007");
    expect(findings[0].severity).toBe("warning");
    expect(findings[0].category).toBe("clarity");
    expect(findings[0].component).toBe("activity");
    expect(findings[0].component_id).toBe(ACT_1_ID);
  });
});
