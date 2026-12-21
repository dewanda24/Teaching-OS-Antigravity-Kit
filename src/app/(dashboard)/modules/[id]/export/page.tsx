import { notFound, redirect } from "next/navigation";
import { DocumentExportClient } from "@/modules/document-engine/components/document-export-client";
import { uuidSchema } from "@/schemas/curriculum";
import {
  getModuleDocumentPreview,
  getSchoolLogoSignedUrl,
  listModuleExports,
} from "@/services/document/document.service";
import { getModuleWithSections } from "@/services/modules/module.service";
import { getAuthenticatedUser } from "@/services/supabase/server";

interface ModuleExportPageProps {
  params: Promise<{ id: string }>;
}

export default async function ModuleExportPage({
  params,
}: ModuleExportPageProps) {
  const { supabase, user } = await getAuthenticatedUser();
  if (!user) {
    redirect("/login");
  }

  const { id } = await params;
  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) {
    notFound();
  }

  let mod;
  try {
    mod = await getModuleWithSections(supabase, user.id, parsedId.data);
  } catch {
    notFound();
  }

  const [preview, initialExports] = await Promise.all([
    getModuleDocumentPreview(supabase, user.id, mod.id),
    listModuleExports(supabase, user.id, mod.id, 20).catch(() => []),
  ]);

  const schoolLogoUrl = await getSchoolLogoSignedUrl(
    supabase,
    preview.school.school_logo_path
  );

  return (
    <DocumentExportClient
      projectId={mod.project_id}
      moduleId={mod.id}
      initialPreview={preview}
      initialExports={initialExports}
      schoolLogoUrl={schoolLogoUrl}
    />
  );
}
