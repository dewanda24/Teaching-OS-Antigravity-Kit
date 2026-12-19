import { notFound, redirect } from "next/navigation";
import { ProjectCurriculumClient } from "@/modules/curriculum-hub/components/project-curriculum-client";
import { projectIdSchema } from "@/schemas/project";
import {
  listCurriculumVersions,
  listObjectivesByProject,
  listOutcomesByVersion,
  listPathwaysByProject,
  type LearningOutcomeRecord,
} from "@/services/curriculum/curriculum.service";
import { getProjectById } from "@/services/projects/project.service";
import { getAuthenticatedUser } from "@/services/supabase/server";

interface ProjectCurriculumPageProps {
  params: Promise<{ id: string }>;
}

export default async function ProjectCurriculumPage({
  params,
}: ProjectCurriculumPageProps) {
  const { supabase, user } = await getAuthenticatedUser();
  if (!user) {
    redirect("/login");
  }

  const { id } = await params;
  const parsedId = projectIdSchema.safeParse(id);
  if (!parsedId.success) {
    notFound();
  }

  const project = await getProjectById(supabase, user.id, parsedId.data);
  if (!project) {
    notFound();
  }

  let availableOutcomes: LearningOutcomeRecord[] = [];
  if (project.curriculum_version_id) {
    availableOutcomes = await listOutcomesByVersion(
      supabase,
      user.id,
      project.curriculum_version_id,
      { phase: project.phase }
    ).catch(() => []);
  } else {
    const versions = await listCurriculumVersions(supabase, user.id).catch(
      () => []
    );
    const lists = await Promise.all(
      versions.map((v) =>
        listOutcomesByVersion(supabase, user.id, v.id).catch(() => [])
      )
    );
    availableOutcomes = lists.flat();
  }

  const [initialObjectives, initialPathways] = await Promise.all([
    listObjectivesByProject(supabase, user.id, project.id).catch(() => []),
    listPathwaysByProject(supabase, user.id, project.id).catch(() => []),
  ]);

  return (
    <ProjectCurriculumClient
      project={project}
      availableOutcomes={availableOutcomes}
      initialObjectives={initialObjectives}
      initialPathways={initialPathways}
    />
  );
}
