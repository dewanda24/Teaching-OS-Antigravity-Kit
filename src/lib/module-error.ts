import { apiError } from "@/lib/api-response";
import { ModuleServiceError } from "@/services/modules/module.service";

export function handleModuleRouteError(
  error: unknown,
  fallbackMessage: string
) {
  if (error instanceof ModuleServiceError) {
    return apiError(error.code, error.message, error.details);
  }
  return apiError("INTERNAL", fallbackMessage);
}
