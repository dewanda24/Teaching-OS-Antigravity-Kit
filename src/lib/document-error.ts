import { apiError } from "@/lib/api-response";
import { DocumentServiceError } from "@/services/document/document.service";

export function handleDocumentRouteError(
  error: unknown,
  fallbackMessage: string
) {
  if (error instanceof DocumentServiceError) {
    return apiError(error.code, error.message, error.details);
  }
  console.error("[document-api]", error);
  return apiError("INTERNAL", fallbackMessage);
}
