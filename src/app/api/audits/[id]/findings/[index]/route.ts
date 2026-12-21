import { apiError, apiSuccess, formatZodError } from "@/lib/api-response";
import { handleAuditRouteError } from "@/lib/audit-error";
import { updateFindingStatusSchema } from "@/schemas/audit";
import { uuidSchema } from "@/schemas/curriculum";
import { updateAuditFindingStatus } from "@/services/audits/audit.service";
import { getAuthenticatedUser } from "@/services/supabase/server";

interface RouteContext {
  params: Promise<{ id: string; index: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { supabase, user } = await getAuthenticatedUser();
    if (!user) {
      return apiError(
        "UNAUTHENTICATED",
        "Sesi login tidak ditemukan. Silakan masuk kembali."
      );
    }

    const { id, index } = await context.params;
    const parsedId = uuidSchema.safeParse(id);
    if (!parsedId.success) {
      return apiError(
        "VALIDATION_ERROR",
        "ID audit tidak valid.",
        formatZodError(parsedId.error)
      );
    }

    if (!/^\d+$/.test(index)) {
      return apiError(
        "VALIDATION_ERROR",
        "Indeks temuan harus berupa bilangan bulat non-negatif."
      );
    }
    const findingIndex = Number.parseInt(index, 10);

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return apiError(
        "VALIDATION_ERROR",
        "Body permintaan harus berupa JSON yang valid."
      );
    }

    const parsed = updateFindingStatusSchema.safeParse(rawBody);
    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Status temuan tidak valid.",
        formatZodError(parsed.error)
      );
    }

    const result = await updateAuditFindingStatus(
      supabase,
      user.id,
      parsedId.data,
      findingIndex,
      parsed.data.status
    );
    return apiSuccess(result);
  } catch (error) {
    return handleAuditRouteError(
      error,
      "Gagal memperbarui status temuan audit."
    );
  }
}
