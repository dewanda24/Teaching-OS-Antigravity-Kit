import { apiError } from "@/lib/api-response";
import { ActivityServiceError } from "@/services/activities/activity.service";

export function handleActivityRouteError(
  error: unknown,
  fallbackMessage: string
) {
  if (error instanceof ActivityServiceError) {
    return apiError(error.code, error.message, error.details);
  }
  return apiError("INTERNAL", fallbackMessage);
}
