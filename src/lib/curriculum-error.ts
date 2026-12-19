import { apiError } from "@/lib/api-response";
import { CurriculumServiceError } from "@/services/curriculum/curriculum.service";

export function handleCurriculumRouteError(
  error: unknown,
  fallbackMessage: string
) {
  if (error instanceof CurriculumServiceError) {
    return apiError(error.code, error.message);
  }
  return apiError("INTERNAL", fallbackMessage);
}
