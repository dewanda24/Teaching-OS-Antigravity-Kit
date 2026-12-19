export const EDUCATION_LEVELS = ["SMA", "SMK"] as const;
export type EducationLevel = (typeof EDUCATION_LEVELS)[number];

export const PHASES = ["E", "F"] as const;
export type Phase = (typeof PHASES)[number];

export const GRADES = ["X", "XI", "XII"] as const;
export type Grade = (typeof GRADES)[number];

export const PROJECT_STATUSES = ["draft", "active", "archived"] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const SUGGESTED_LEARNING_MODELS = [
  "Problem Based Learning",
  "Project Based Learning",
  "Discovery Learning",
  "Inquiry-Based Learning",
  "Cooperative Learning",
  "Direct Instruction",
] as const;

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  draft: "Draft",
  active: "Aktif",
  archived: "Diarsipkan",
};
