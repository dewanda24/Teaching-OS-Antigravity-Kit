import { notFound, redirect } from "next/navigation";
import { ProjectModulesClient } from "@/modules/module-builder/components/project-modules-client";
import { projectIdSchema } from "@/schemas/project";
import { listModulesByProject } from "@/services/modules/module.service";
import { getProjectById } from "@/services/projects/project.service";
import { getAuthenticatedUser } from "@/services/supabase/server";

interface ProjectModulesPageProps {
  params: Promise<{ id: string }>;
}

export default async function ProjectModulesPage({
  params,
}: ProjectModulesPageProps) {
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

  const initialModules = await listModulesByProject(
    supabase,
    user.id,
    project.id
  ).catch(() => []);

  return (
    <ProjectModulesClient project={project} initialModules={initialModules} />
  );
}
