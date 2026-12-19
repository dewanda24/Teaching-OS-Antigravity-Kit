import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, BookOpen, FileText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PROJECT_STATUS_LABELS } from "@/lib/constants/learning";
import { DeleteProjectDialog } from "@/modules/foundation/components/delete-project-dialog";
import { ProjectForm } from "@/modules/foundation/components/project-form";
import { projectIdSchema } from "@/schemas/project";
import { listCurriculumVersions } from "@/services/curriculum/curriculum.service";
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

  const [dependencies, curriculumVersions] = await Promise.all([
    getProjectDependencies(supabase, user.id, project.id).then(
      (deps) => deps ?? { modules: 0, objectives: 0 }
    ),
    listCurriculumVersions(supabase, user.id).catch(() => []),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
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

        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href={`/projects/${project.id}/curriculum`}>
              <BookOpen aria-hidden="true" />
              Kelola TP &amp; ATP
            </Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href={`/projects/${project.id}/modules`}>
              <FileText aria-hidden="true" />
              Kelola Modul Ajar
            </Link>
          </Button>
        </div>
      </div>

      <ProjectForm
        mode="edit"
        projectId={project.id}
        curriculumVersions={curriculumVersions}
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
          curriculum_version_id: project.curriculum_version_id ?? "",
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
