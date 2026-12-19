import type { ReferencesContent, SectionType } from "@/schemas/module";
import type {
  GeneratedActivitiesOutput,
  GeneratedAssessmentItemsOutput,
  GenerationType,
  ModuleSectionAIOutput,
} from "../schemas/generation.schemas";
import type { AIProjectContext } from "../types/provider";

export interface PedagogicalValidationResult<T> {
  valid: boolean;
  errors: string[];
  warnings: string[];
  sanitizedOutput: T;
}

const URL_REGEX = /https?:\/\/[^\s"'<>)\]]+/gi;

function extractAllUrls(value: unknown): string[] {
  const serialized = JSON.stringify(value);
  const matches = serialized.match(URL_REGEX) ?? [];
  return Array.from(new Set(matches.map((u) => u.replace(/[.,;]+$/, ""))));
}

function getAllowedUrls(context: AIProjectContext): Set<string> {
  const allowed = new Set<string>();
  for (const ref of context.curriculum_references) {
    if (ref.source_url) {
      allowed.add(ref.source_url.trim().replace(/\/+$/, ""));
    }
  }
  if (context.user_instruction) {
    const userUrls = context.user_instruction.match(URL_REGEX) ?? [];
    for (const url of userUrls) {
      allowed.add(url.trim().replace(/[.,;]+$/, "").replace(/\/+$/, ""));
    }
  }
  return allowed;
}

function findUnverifiedUrls(output: unknown, context: AIProjectContext): string[] {
  const allowed = getAllowedUrls(context);
  const found = extractAllUrls(output);
  return found.filter((url) => !allowed.has(url.replace(/\/+$/, "")));
}

/**
 * Validator pedagogis rule-based (AI-GUIDELINES.md §5).
 * Memeriksa kode TP, batas durasi aktivitas, pemetaan soal ↔ TP, dan larangan URL/referensi palsu.
 */
export function validatePedagogicalOutput<T>(params: {
  generationType: GenerationType;
  sectionType?: SectionType;
  context: AIProjectContext;
  output: T;
}): PedagogicalValidationResult<T> {
  const { generationType, sectionType, context, output } = params;
  const errors: string[] = [];
  const warnings: string[] = [];
  const validTpCodes = new Set(context.objectives.map((tp) => tp.code));

  // 1. Cek URL yang tidak berasal dari curriculum_references / input pengguna
  const unverifiedUrls = findUnverifiedUrls(output, context);
  if (unverifiedUrls.length > 0) {
    errors.push(
      `Ditemukan URL yang tidak berasal dari curriculum_references atau input pengguna: ${unverifiedUrls.join(", ")}`
    );
  }

  if (generationType === "module_section") {
    const data = structuredClone(output) as unknown as ModuleSectionAIOutput;

    // 2. Kode TP yang dirujuk harus berasal dari TP proyek (tidak mengarang kode TP baru)
    const unknownTpCodes = data.referenced_tp_codes.filter(
      (code) => !validTpCodes.has(code)
    );
    if (unknownTpCodes.length > 0) {
      errors.push(
        `AI merujuk kode TP yang tidak terdaftar di proyek: ${unknownTpCodes.join(", ")}`
      );
    }

    if (context.objectives.length > 0 && data.referenced_tp_codes.length === 0) {
      warnings.push(
        "Output tidak mencantumkan kode TP proyek secara eksplisit; mohon tinjau kesesuaiannya dengan TP."
      );
    }

    // 3. Khusus section references: pastikan item non-curriculum_references diberi tanda perlu diverifikasi guru
    if (sectionType === "references" && data.content.format === "structured") {
      const allowedRefIds = new Set(
        context.curriculum_references.map((r) => r.id)
      );
      const refContent = data.content as ReferencesContent;
      refContent.data.items = refContent.data.items.map((item) => {
        const isKnownCurriculumRef = Boolean(
          item.curriculum_reference_id &&
            allowedRefIds.has(item.curriculum_reference_id)
        );
        if (!isKnownCurriculumRef) {
          warnings.push(
            `Referensi "${item.title}" bukan dari curriculum_references dan ditandai perlu diverifikasi guru.`
          );
        }
        return {
          ...item,
          curriculum_reference_id: isKnownCurriculumRef
            ? item.curriculum_reference_id
            : null,
          verified_by_teacher: isKnownCurriculumRef,
        };
      });
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      sanitizedOutput: data as unknown as T,
    };
  }

  if (generationType === "activities") {
    const data = output as unknown as GeneratedActivitiesOutput;

    // Total durasi aktivitas tidak boleh melebihi alokasi waktu proyek
    const totalDuration = data.activities.reduce(
      (sum, act) => sum + act.duration_minutes,
      0
    );
    if (totalDuration > context.project.allocation_minutes) {
      errors.push(
        `Total durasi aktivitas (${totalDuration} menit) melebihi alokasi waktu proyek (${context.project.allocation_minutes} menit).`
      );
    }

    for (const act of data.activities) {
      const invalidCodes = act.tp_codes.filter((c) => !validTpCodes.has(c));
      if (invalidCodes.length > 0) {
        errors.push(
          `Aktivitas "${act.title}" merujuk kode TP tidak valid: ${invalidCodes.join(", ")}`
        );
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      sanitizedOutput: output,
    };
  }

  if (generationType === "assessment_items") {
    const data = output as unknown as GeneratedAssessmentItemsOutput;

    for (let i = 0; i < data.items.length; i++) {
      const item = data.items[i]!;
      if (item.tp_codes.length === 0) {
        errors.push(
          `Butir soal #${i + 1} belum menunjuk minimal satu TP proyek.`
        );
      }
      const invalidCodes = item.tp_codes.filter((c) => !validTpCodes.has(c));
      if (invalidCodes.length > 0) {
        errors.push(
          `Butir soal #${i + 1} merujuk kode TP tidak valid: ${invalidCodes.join(", ")}`
        );
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      sanitizedOutput: output,
    };
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    sanitizedOutput: output,
  };
}
