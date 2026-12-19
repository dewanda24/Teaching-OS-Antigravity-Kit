import crypto from "node:crypto";

export interface OfficialCurriculumJson {
  curriculum_version: {
    name: string;
    version: string;
    effective_year: number | null;
    source_name: string;
    source_url: string | null;
    source_file?: string;
    created_by: null;
  };
  learning_outcomes: Array<{
    phase: "D" | "E" | "F";
    element: string;
    code: string;
    description: string;
    source_reference: string;
    in_mvp_scope: boolean;
  }>;
}

export interface OfficialCpSeedPlan {
  curriculumVersion: {
    id: string;
    name: string;
    version: string;
    effective_year: number;
    source_name: string;
    source_url: string | null;
    created_by: null;
  };
  officialReference: {
    id: string;
    curriculum_version_id: string;
    title: string;
    reference_type: "regulation";
    source_name: string;
    source_url: string | null;
    page_or_section: string;
    note: string;
    created_by: null;
  };
  learningOutcomes: Array<{
    id: string;
    curriculum_version_id: string;
    subject: "Informatika";
    phase: "E" | "F";
    element: string;
    description: string;
    source_reference: string;
  }>;
}

/**
 * Menghasilkan UUID deterministik (format v5-compatible) dari key kanonis
 * agar proses seed 100% deterministik dan idempoten lintas eksekusi.
 */
export function deterministicUuid(key: string): string {
  const hash = crypto.createHash("sha256").update(key, "utf8").digest();
  // Set version 5 (0101) & RFC 4122 variant (10xx)
  hash[6] = (hash[6]! & 0x0f) | 0x50;
  hash[8] = (hash[8]! & 0x3f) | 0x80;
  const hex = hash.subarray(0, 16).toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

function assertNoTodoPlaceholder(value: string | null | undefined, field: string) {
  if (!value || value.includes("TODO_PEMILIK")) {
    throw new Error(
      `Field "${field}" masih kosong atau berisi TODO_PEMILIK. Lengkapi sebelum seed.`
    );
  }
}

export function buildOfficialCpSeedPlan(
  raw: OfficialCurriculumJson
): OfficialCpSeedPlan {
  const cv = raw.curriculum_version;
  assertNoTodoPlaceholder(cv.name, "curriculum_version.name");
  assertNoTodoPlaceholder(cv.version, "curriculum_version.version");
  assertNoTodoPlaceholder(cv.source_name, "curriculum_version.source_name");
  if (cv.source_url && cv.source_url.includes("TODO_PEMILIK")) {
    throw new Error(
      'Field "curriculum_version.source_url" masih berisi TODO_PEMILIK.'
    );
  }
  if (typeof cv.effective_year !== "number") {
    throw new Error(
      'Field "curriculum_version.effective_year" harus berupa angka tahun.'
    );
  }
  if (cv.created_by !== null) {
    throw new Error(
      'Data kurikulum resmi wajib memiliki "created_by": null.'
    );
  }

  const versionId = deterministicUuid(
    `teaching-os:curriculum_version:${cv.name}:${cv.version}`
  );

  const mvpOutcomes = raw.learning_outcomes.filter(
    (item): item is OfficialCurriculumJson["learning_outcomes"][number] & {
      phase: "E" | "F";
    } => item.in_mvp_scope === true && (item.phase === "E" || item.phase === "F")
  );

  if (mvpOutcomes.length === 0) {
    throw new Error("Tidak ada entri learning_outcomes dengan in_mvp_scope=true.");
  }

  const officialReferenceId = deterministicUuid(
    `teaching-os:curriculum_reference:${cv.version}:regulation`
  );

  return {
    curriculumVersion: {
      id: versionId,
      name: cv.name,
      version: cv.version,
      effective_year: cv.effective_year,
      source_name: cv.source_name,
      source_url: cv.source_url,
      created_by: null,
    },
    officialReference: {
      id: officialReferenceId,
      curriculum_version_id: versionId,
      title: `${cv.name} (${cv.version})`,
      reference_type: "regulation",
      source_name: cv.source_name,
      source_url: cv.source_url,
      page_or_section: "Bagian XI. Capaian Pembelajaran Informatika (Fase E–F)",
      note:
        cv.source_file ??
        "Sumber resmi CP Informatika SMA/MA/Paket C (Fase E–F).",
      created_by: null,
    },
    learningOutcomes: mvpOutcomes.map((item) => ({
      id: deterministicUuid(
        `teaching-os:learning_outcome:${cv.version}:${item.phase}:${item.code}`
      ),
      curriculum_version_id: versionId,
      subject: "Informatika",
      phase: item.phase,
      element: item.element,
      // Teks disalin PERSIS tanpa modifikasi (aturan D5)
      description: item.description,
      source_reference: item.source_reference,
    })),
  };
}

function sqlText(value: string | null): string {
  if (value === null) return "null";
  return `'${value.replaceAll("'", "''")}'`;
}

export function renderOfficialCpSeedSql(plan: OfficialCpSeedPlan): string {
  const cv = plan.curriculumVersion;
  const ref = plan.officialReference;

  const lines: string[] = [
    "-- supabase/seed.sql",
    "-- Dihasilkan secara deterministik dari data/curriculum/informatika-cp.json (P3-T10).",
    "-- HANYA memuat entri in_mvp_scope = true (Fase E & F) dengan created_by = null (read-only).",
    "-- Teks description disalin PERSIS dari sumber resmi; JANGAN diubah manual.",
    "",
    "begin;",
    "",
    "insert into public.curriculum_versions (",
    "  id, name, version, effective_year, source_name, source_url, created_by",
    ") values (",
    `  ${sqlText(cv.id)},`,
    `  ${sqlText(cv.name)},`,
    `  ${sqlText(cv.version)},`,
    `  ${cv.effective_year},`,
    `  ${sqlText(cv.source_name)},`,
    `  ${sqlText(cv.source_url)},`,
    "  null",
    ") on conflict (id) do nothing;",
    "",
    "insert into public.curriculum_references (",
    "  id, curriculum_version_id, title, reference_type, source_name, source_url, page_or_section, note, created_by",
    ") values (",
    `  ${sqlText(ref.id)},`,
    `  ${sqlText(ref.curriculum_version_id)},`,
    `  ${sqlText(ref.title)},`,
    `  ${sqlText(ref.reference_type)},`,
    `  ${sqlText(ref.source_name)},`,
    `  ${sqlText(ref.source_url)},`,
    `  ${sqlText(ref.page_or_section)},`,
    `  ${sqlText(ref.note)},`,
    "  null",
    ") on conflict (id) do nothing;",
    "",
  ];

  for (const outcome of plan.learningOutcomes) {
    lines.push(
      "insert into public.learning_outcomes (",
      "  id, curriculum_version_id, subject, phase, element, description, source_reference",
      ") values (",
      `  ${sqlText(outcome.id)},`,
      `  ${sqlText(outcome.curriculum_version_id)},`,
      `  ${sqlText(outcome.subject)},`,
      `  ${sqlText(outcome.phase)},`,
      `  ${sqlText(outcome.element)},`,
      `  ${sqlText(outcome.description)},`,
      `  ${sqlText(outcome.source_reference)}`,
      ") on conflict (id) do nothing;",
      ""
    );
  }

  lines.push("commit;", "");
  return lines.join("\n");
}
