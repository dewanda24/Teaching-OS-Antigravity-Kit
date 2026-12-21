import { notFound, redirect } from "next/navigation";
import { ModuleAuditorClient } from "@/modules/module-auditor/components/module-auditor-client";
import { uuidSchema } from "@/schemas/curriculum";
import { listModuleAudits } from "@/services/audits/audit.service";
import { getModuleWithSections } from "@/services/modules/module.service";
import { getProjectById } from "@/services/projects/project.service";
import { getAuthenticatedUser } from "@/services/supabase/server";

interface ModuleAuditPageProps {
  params: Promise<{ id: string }>;
}

export default async function ModuleAuditPage({
  params,
}: ModuleAuditPageProps) {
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

  const project = await getProjectById(supabase, user.id, mod.project_id);
  if (!project) {
    notFound();
  }

  const initialAudits = await listModuleAudits(
    supabase,
    user.id,
    mod.id,
    20
  ).catch(() => []);

  return (
    <ModuleAuditorClient
      project={project}
      moduleData={mod}
      initialAudits={initialAudits}
    />
  );
}
