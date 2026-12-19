import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PROJECT_STATUS_LABELS } from "@/lib/constants/learning";
import { DeleteProjectDialog } from "@/modules/foundation/components/delete-project-dialog";
import { ProjectForm } from "@/modules/foundation/components/project-form";
import { projectIdSchema } from "@/schemas/project";
import {
  getProjectById,
  getProjectDependencies,
} from "@/services/projects/project.service";
import { getAuthenticatedUser } from "@/services/supabase/server";

interface ProjectDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function ProjectDetailPage({
  params,
}: ProjectDetailPageProps) {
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

  const dependencies = (await getProjectDependencies(
    supabase,
    user.id,
    project.id
  )) ?? { modules: 0, objectives: 0 };

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/projects"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Kembali ke daftar proyek
        </Link>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            {project.name}
          </h1>
          <Badge
            variant={
              project.status === "active"
                ? "default"
                : project.status === "draft"
                  ? "secondary"
                  : "muted"
            }
          >
            {PROJECT_STATUS_LABELS[project.status]}
          </Badge>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          {project.education_level} · Fase {project.phase} · Kelas{" "}
          {project.grade} · {project.subject} · {project.allocation_minutes}{" "}
          menit
        </p>
      </div>

      <ProjectForm
        mode="edit"
        projectId={project.id}
        initialValues={{
          name: project.name,
          description: project.description ?? "",
          education_level: project.education_level,
          phase: project.phase,
          grade: project.grade,
          subject: project.subject,
          topic: project.topic,
          allocation_minutes: project.allocation_minutes,
          status: project.status,
          learner_characteristics: project.learner_characteristics ?? "",
          learning_model: project.learning_model ?? "",
          facilities: project.facilities ?? "",
        }}
      />

      <DeleteProjectDialog
        projectId={project.id}
        projectName={project.name}
        dependencies={dependencies}
      />
    </div>
  );
}
