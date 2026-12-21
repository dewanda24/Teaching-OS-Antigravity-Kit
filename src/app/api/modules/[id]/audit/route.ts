import { apiError, apiSuccess, formatZodError } from "@/lib/api-response";
import { handleAuditRouteError } from "@/lib/audit-error";
import { uuidSchema } from "@/schemas/curriculum";
import { runModuleAudit } from "@/services/audits/audit.service";
import { getAuthenticatedUser } from "@/services/supabase/server";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(_request: Request, context: RouteContext) {
  try {
    const { supabase, user } = await getAuthenticatedUser();
    if (!user) {
      return apiError(
        "UNAUTHENTICATED",
        "Sesi login tidak ditemukan. Silakan masuk kembali."
      );
    }

    const { id } = await context.params;
    const parsedId = uuidSchema.safeParse(id);
    if (!parsedId.success) {
      return apiError(
        "VALIDATION_ERROR",
        "ID modul tidak valid.",
        formatZodError(parsedId.error)
      );
    }

    const audit = await runModuleAudit(supabase, user.id, parsedId.data);
    return apiSuccess(audit, 201);
  } catch (error) {
    return handleAuditRouteError(
      error,
      "Gagal menjalankan audit kualitas modul."
    );
  }
}
