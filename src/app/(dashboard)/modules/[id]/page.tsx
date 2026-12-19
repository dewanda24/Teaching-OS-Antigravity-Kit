import { notFound, redirect } from "next/navigation";
import { ModuleBuilderWorkspace } from "@/modules/module-builder/components/module-builder-workspace";
import { uuidSchema } from "@/schemas/curriculum";
import { listProjectAIGenerations } from "@/services/ai/generators/generation.service";
import {
  listObjectivesByProject,
  listReferencesByVersion,
} from "@/services/curriculum/curriculum.service";
import {
  getModuleWithSections,
  listModuleVersions,
} from "@/services/modules/module.service";
import { getProjectById } from "@/services/projects/project.service";
import { getAuthenticatedUser } from "@/services/supabase/server";

interface ModuleEditorPageProps {
  params: Promise<{ id: string }>;
}

export default async function ModuleEditorPage({
  params,
}: ModuleEditorPageProps) {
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

  const [objectives, curriculumReferences, versions, aiGenerations] =
    await Promise.all([
      listObjectivesByProject(supabase, user.id, project.id).catch(() => []),
      project.curriculum_version_id
        ? listReferencesByVersion(
            supabase,
            user.id,
            project.curriculum_version_id
          ).catch(() => [])
        : Promise.resolve([]),
      listModuleVersions(supabase, user.id, mod.id).catch(() => []),
      listProjectAIGenerations(supabase, user.id, project.id, 15).catch(
        () => []
      ),
    ]);

  return (
    <ModuleBuilderWorkspace
      initialModule={mod}
      project={project}
      objectives={objectives}
      curriculumReferences={curriculumReferences}
      initialVersions={versions}
      initialAIGenerations={aiGenerations}
    />
  );
}
