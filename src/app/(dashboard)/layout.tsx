import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { getAuthenticatedUser } from "@/services/supabase/server";

export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let userEmail = "";
  let userName: string | null = null;
  let schoolName: string | null = null;

  try {
    const { supabase, user } = await getAuthenticatedUser();
    if (!user) {
      redirect("/login");
    }

    userEmail = user.email ?? "";
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, school_name")
      .eq("id", user.id)
      .maybeSingle();

    userName =
      profile?.full_name ??
      (typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name
        : null);
    schoolName = profile?.school_name ?? null;
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "digest" in error &&
      typeof error.digest === "string" &&
      error.digest.startsWith("NEXT_REDIRECT")
    ) {
      throw error;
    }
    redirect("/login");
  }

  return (
    <DashboardShell
      userEmail={userEmail}
      userName={userName}
      schoolName={schoolName}
    >
      {children}
    </DashboardShell>
  );
}
