import { notFound, redirect } from "next/navigation";
import { LearningDesignerClient } from "@/modules/learning-designer/components/learning-designer-client";
import { uuidSchema } from "@/schemas/curriculum";
import { listActivitiesByModule } from "@/services/activities/activity.service";
import { listObjectivesByProject } from "@/services/curriculum/curriculum.service";
import { getModuleWithSections } from "@/services/modules/module.service";
import { getProjectById } from "@/services/projects/project.service";
import { getAuthenticatedUser } from "@/services/supabase/server";

interface ModuleActivitiesPageProps {
  params: Promise<{ id: string }>;
}

export default async function ModuleActivitiesPage({
  params,
}: ModuleActivitiesPageProps) {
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

  const [objectives, initialData] = await Promise.all([
    listObjectivesByProject(supabase, user.id, project.id).catch(() => []),
    listActivitiesByModule(supabase, user.id, mod.id).catch(() => ({
      items: [],
      summary: {
        allocation_minutes: project.allocation_minutes,
        total_minutes: 0,
        remaining_minutes: project.allocation_minutes,
        by_stage: { opening: 0, core: 0, closing: 0 },
        status: "under" as const,
      },
      mapped_objective_ids: [],
      unmapped_objective_ids: [],
    })),
  ]);

  return (
    <LearningDesignerClient
      project={project}
      moduleData={mod}
      objectives={objectives}
      initialData={initialData}
    />
  );
}
