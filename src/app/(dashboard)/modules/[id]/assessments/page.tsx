import { notFound, redirect } from "next/navigation";
import { AssessmentLabClient } from "@/modules/assessment-lab/components/assessment-lab-client";
import { uuidSchema } from "@/schemas/curriculum";
import { listAssessmentsByModule } from "@/services/assessments/assessment.service";
import { listObjectivesByProject } from "@/services/curriculum/curriculum.service";
import { getModuleWithSections } from "@/services/modules/module.service";
import { getProjectById } from "@/services/projects/project.service";
import { getAuthenticatedUser } from "@/services/supabase/server";

interface ModuleAssessmentsPageProps {
  params: Promise<{ id: string }>;
}

export default async function ModuleAssessmentsPage({
  params,
}: ModuleAssessmentsPageProps) {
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
    listAssessmentsByModule(supabase, user.id, mod.id).catch(() => ({
      assessments: [],
      mapped_objective_ids: [],
      unmapped_objective_ids: [],
    })),
  ]);

  return (
    <AssessmentLabClient
      project={project}
      moduleData={mod}
      objectives={objectives}
      initialData={initialData}
    />
  );
}
