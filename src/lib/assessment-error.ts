import { apiError } from "@/lib/api-response";
import { AssessmentServiceError } from "@/services/assessments/assessment.service";

export function handleAssessmentRouteError(
  error: unknown,
  fallbackMessage: string
) {
  if (error instanceof AssessmentServiceError) {
    return apiError(error.code, error.message, error.details);
  }
  return apiError("INTERNAL", fallbackMessage);
}
