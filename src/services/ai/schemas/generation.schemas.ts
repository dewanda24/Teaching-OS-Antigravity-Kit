import { z } from "zod";
import {
  SECTION_CONTENT_SCHEMAS,
  SECTION_TYPES,
  type SectionContent,
  type SectionType,
} from "@/schemas/module";

export const GENERATION_TYPES = [
  "module_section",
  "assessment_items",
  "activities",
] as const;

export type GenerationType = (typeof GENERATION_TYPES)[number];

export const generateModuleRequestSchema = z
  .object({
    project_id: z.string().uuid("ID proyek tidak valid."),
    module_id: z.string().uuid("ID modul tidak valid."),
    generation_type: z.enum(GENERATION_TYPES),
    section_type: z.enum(SECTION_TYPES).optional(),
    context: z
      .string()
      .trim()
      .max(1500, "Instruksi tambahan maksimal 1500 karakter.")
      .optional(),
  })
  .refine(
    (data) =>
      data.generation_type !== "module_section" ||
      data.section_type !== undefined,
    {
      message:
        "section_type wajib diisi ketika generation_type adalah module_section.",
      path: ["section_type"],
    }
  );

export const approveGenerationRequestSchema = z.object({
  edited_content: z.unknown().optional(),
  target_assessment_id: z.string().uuid("ID asesmen target tidak valid.").optional(),
});

export interface ModuleSectionAIOutput {
  content: SectionContent;
  rationale: string;
  assumptions: string[];
  referenced_tp_codes: string[];
}

export function createModuleSectionOutputSchema(
  sectionType: SectionType
): z.ZodType<ModuleSectionAIOutput> {
  const contentSchema = SECTION_CONTENT_SCHEMAS[sectionType];
  return z.object({
    content: contentSchema,
    rationale: z
      .string()
      .trim()
      .min(5, "Alasan pedagogis (rationale) wajib disertakan.")
      .max(1500),
    assumptions: z.array(z.string().trim().max(400)).max(10).default([]),
    referenced_tp_codes: z.array(z.string().trim().max(40)).max(30).default([]),
  }) as z.ZodType<ModuleSectionAIOutput>;
}

export const generatedActivityItemSchema = z.object({
  title: z.string().trim().min(2).max(200),
  stage: z.enum(["opening", "core", "closing"]),
  description: z.string().trim().min(5).max(1500),
  instructions: z.string().trim().min(10).max(2000),
  duration_minutes: z.number().int().min(1).max(10000),
  method: z.string().trim().max(120).optional().default(""),
  media_resources: z.string().trim().max(500).optional().default(""),
  tp_codes: z.array(z.string().trim().max(40)).min(1),
});

export const generatedActivitiesOutputSchema = z.object({
  activities: z.array(generatedActivityItemSchema).min(1).max(20),
  rationale: z.string().trim().min(5).max(1500),
  assumptions: z.array(z.string().trim().max(400)).max(10).default([]),
});

export const generatedAssessmentItemSchema = z.object({
  question_type: z.enum([
    "multiple_choice",
    "true_false",
    "short_answer",
    "essay",
    "practical",
    "project",
    "observation",
  ]),
  question: z.string().trim().min(10).max(2000),
  options: z.array(z.string().trim().min(1).max(400)).nullable().optional(),
  answer_key: z.string().trim().min(1).max(1500),
  explanation: z.string().trim().min(5).max(1500),
  score: z.number().positive().max(1000),
  tp_codes: z.array(z.string().trim().max(40)).min(1),
});

export const generatedAssessmentItemsOutputSchema = z.object({
  items: z.array(generatedAssessmentItemSchema).min(1).max(30),
  rationale: z.string().trim().min(5).max(1500),
  assumptions: z.array(z.string().trim().max(400)).max(10).default([]),
});

export type GenerateModuleRequest = z.infer<typeof generateModuleRequestSchema>;
export type GeneratedActivitiesOutput = z.infer<
  typeof generatedActivitiesOutputSchema
>;
export type GeneratedAssessmentItemsOutput = z.infer<
  typeof generatedAssessmentItemsOutputSchema
>;
