import { apiError } from "@/lib/api-response";
import { AuditServiceError } from "@/services/audits/audit.service";

export function handleAuditRouteError(error: unknown, fallbackMessage: string) {
  if (error instanceof AuditServiceError) {
    return apiError(error.code, error.message, error.details);
  }
  console.error("[audit-api]", error);
  return apiError("INTERNAL", fallbackMessage);
}
