import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildOfficialCpSeedPlan,
  renderOfficialCpSeedSql,
  type OfficialCurriculumJson,
} from "@/services/curriculum/official-cp-seed";

const ROOT = process.cwd();
const JSON_PATH = path.join(ROOT, "data", "curriculum", "informatika-cp.json");
const SEED_PATH = path.join(ROOT, "supabase", "seed.sql");

describe("Official CP Seed Generator & Verbatim Integrity (P3-T10)", () => {
  it("memuat tepat 6 CP MVP (2 Fase E, 4 Fase F, 0 Fase D) dengan teks persis dan created_by = null", () => {
    const raw = JSON.parse(
      fs.readFileSync(JSON_PATH, "utf8")
    ) as OfficialCurriculumJson;

    const plan1 = buildOfficialCpSeedPlan(raw);
    const plan2 = buildOfficialCpSeedPlan(raw);

    // Deterministik 100%
    expect(plan1).toEqual(plan2);

    // Data resmi wajib created_by = null
    expect(plan1.curriculumVersion.created_by).toBeNull();
    expect(plan1.officialReference.created_by).toBeNull();
    expect(plan1.curriculumVersion.version).toBe("046/H/KR/2025");
    expect(plan1.curriculumVersion.effective_year).toBe(2025);

    // Tepat 6 entri MVP: 2 Fase E + 4 Fase F, tanpa Fase D
    expect(plan1.learningOutcomes).toHaveLength(6);
    expect(
      plan1.learningOutcomes.filter((o) => o.phase === "E")
    ).toHaveLength(2);
    expect(
      plan1.learningOutcomes.filter((o) => o.phase === "F")
    ).toHaveLength(4);

    // Teks description disalin PERSIS karakter per karakter dari JSON sumber
    const mvpSource = raw.learning_outcomes.filter((o) => o.in_mvp_scope);
    expect(plan1.learningOutcomes.map((o) => o.description)).toEqual(
      mvpSource.map((o) => o.description)
    );

    // supabase/seed.sql di repo sinkron 100% dengan generator
    const generatedSql = renderOfficialCpSeedSql(plan1);
    const diskSql = fs.readFileSync(SEED_PATH, "utf8").replaceAll("\r\n", "\n");
    expect(diskSql).toBe(generatedSql);
  });

  it("menolak metadata yang masih berisi TODO_PEMILIK", () => {
    const raw = JSON.parse(
      fs.readFileSync(JSON_PATH, "utf8")
    ) as OfficialCurriculumJson;

    expect(() =>
      buildOfficialCpSeedPlan({
        ...raw,
        curriculum_version: {
          ...raw.curriculum_version,
          version: "TODO_PEMILIK",
        },
      })
    ).toThrow(/TODO_PEMILIK/);
  });
});
