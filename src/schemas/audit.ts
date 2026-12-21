import { z } from "zod";

export const AUDIT_TYPES = ["rule_based", "ai"] as const;
export type AuditType = (typeof AUDIT_TYPES)[number];

export const AUDIT_STATUSES = ["running", "completed", "failed"] as const;
export type AuditStatus = (typeof AUDIT_STATUSES)[number];

export const FINDING_SEVERITIES = ["error", "warning", "info"] as const;
export type FindingSeverity = (typeof FINDING_SEVERITIES)[number];

export const FINDING_SEVERITY_LABELS: Record<FindingSeverity, string> = {
  error: "Error",
  warning: "Peringatan",
  info: "Info",
};

export const FINDING_STATUSES = ["open", "resolved", "dismissed"] as const;
export type FindingStatus = (typeof FINDING_STATUSES)[number];

export const FINDING_STATUS_LABELS: Record<FindingStatus, string> = {
  open: "Terbuka",
  resolved: "Terselesaikan",
  dismissed: "Diabaikan",
};

export const FINDING_CATEGORIES = [
  "completeness",
  "alignment",
  "time_allocation",
  "assessment",
  "clarity",
] as const;
export type FindingCategory = (typeof FINDING_CATEGORIES)[number];

export const FINDING_CATEGORY_LABELS: Record<FindingCategory, string> = {
  completeness: "Kelengkapan Modul",
  alignment: "Keselarasan TP",
  time_allocation: "Alokasi Waktu",
  assessment: "Asesmen",
  clarity: "Kejelasan Instruksi",
};

export const FINDING_COMPONENTS = [
  "project",
  "module",
  "module_section",
  "learning_objective",
  "activity",
  "assessment",
] as const;
export type FindingComponent = (typeof FINDING_COMPONENTS)[number];

export const AUDIT_RULE_IDS = [
  "RULE-001",
  "RULE-002",
  "RULE-003",
  "RULE-004",
  "RULE-005",
  "RULE-006",
  "RULE-007",
] as const;
export type AuditRuleId = (typeof AUDIT_RULE_IDS)[number];

export const auditFindingSchema = z.object({
  rule_id: z.enum(AUDIT_RULE_IDS),
  severity: z.enum(FINDING_SEVERITIES),
  category: z.enum(FINDING_CATEGORIES),
  component: z.enum(FINDING_COMPONENTS),
  component_id: z.string().uuid().nullable(),
  message: z.string().trim().min(5).max(1000),
  recommendation: z.string().trim().min(5).max(1000),
  status: z.enum(FINDING_STATUSES).default("open"),
});

export const auditFindingsArraySchema = z.array(auditFindingSchema);

export const updateFindingStatusSchema = z.object({
  status: z.enum(FINDING_STATUSES, {
    message: "Status temuan harus open, resolved, atau dismissed.",
  }),
});

export type AuditFinding = z.infer<typeof auditFindingSchema>;
export type UpdateFindingStatusInput = z.infer<typeof updateFindingStatusSchema>;
