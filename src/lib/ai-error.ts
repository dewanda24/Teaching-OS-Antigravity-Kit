import { apiError } from "@/lib/api-response";
import { AIServiceError } from "@/services/ai/types/provider";

export function handleAIRouteError(error: unknown, fallbackMessage: string) {
  if (error instanceof AIServiceError) {
    return apiError(error.code, error.message, error.details);
  }
  return apiError("INTERNAL", fallbackMessage);
}
