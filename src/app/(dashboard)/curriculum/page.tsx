import { redirect } from "next/navigation";
import { CurriculumHubClient } from "@/modules/curriculum-hub/components/curriculum-hub-client";
import {
  listCurriculumVersions,
  listOutcomesByVersion,
  listReferencesByVersion,
} from "@/services/curriculum/curriculum.service";
import { getAuthenticatedUser } from "@/services/supabase/server";

export default async function CurriculumHubPage() {
  const { supabase, user } = await getAuthenticatedUser();
  if (!user) {
    redirect("/login");
  }

  const versions = await listCurriculumVersions(supabase, user.id).catch(
    () => []
  );

  const firstVersionId = versions[0]?.id ?? null;
  const [initialOutcomes, initialReferences] = firstVersionId
    ? await Promise.all([
        listOutcomesByVersion(supabase, user.id, firstVersionId).catch(
          () => []
        ),
        listReferencesByVersion(supabase, user.id, firstVersionId).catch(
          () => []
        ),
      ])
    : [[], []];

  return (
    <CurriculumHubClient
      initialVersions={versions}
      initialOutcomes={initialOutcomes}
      initialReferences={initialReferences}
    />
  );
}
