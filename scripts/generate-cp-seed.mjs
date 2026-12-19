import fs from "node:fs";
import path from "node:path";
import {
  buildOfficialCpSeedPlan,
  renderOfficialCpSeedSql,
} from "../src/services/curriculum/official-cp-seed.ts";

const rootDir = process.cwd();
const inputPath = path.join(rootDir, "data", "curriculum", "informatika-cp.json");
const outputPath = path.join(rootDir, "supabase", "seed.sql");

const raw = JSON.parse(fs.readFileSync(inputPath, "utf8"));
const plan = buildOfficialCpSeedPlan(raw);
const sql = renderOfficialCpSeedSql(plan);

fs.writeFileSync(outputPath, sql, "utf8");
console.log(
  `Generated ${outputPath} (${plan.learningOutcomes.length} official CP entries, version ${plan.curriculumVersion.version}).`
);
