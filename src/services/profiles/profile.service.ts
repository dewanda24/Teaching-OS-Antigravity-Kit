import type { SupabaseClient } from "@supabase/supabase-js";
import type { ProfileUpdateInput } from "@/schemas/profile";

export interface ProfileRecord {
  id: string;
  full_name: string | null;
  institution: string | null;
  subject: string;
  avatar_url: string | null;
  school_name: string | null;
  school_address: string | null;
  teacher_nip: string | null;
  principal_name: string | null;
  school_logo_path: string | null;
  created_at: string;
  updated_at: string;
}

const PROFILE_COLUMNS =
  "id, full_name, institution, subject, avatar_url, school_name, school_address, teacher_nip, principal_name, school_logo_path, created_at, updated_at";

export async function getProfileByUserId(
  supabase: SupabaseClient,
  userId: string
): Promise<ProfileRecord | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select(PROFILE_COLUMNS)
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data as ProfileRecord | null;
}

function toNullable(value: string | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export async function updateProfileByUserId(
  supabase: SupabaseClient,
  userId: string,
  input: ProfileUpdateInput
): Promise<ProfileRecord | null> {
  const { data, error } = await supabase
    .from("profiles")
    .update({
      full_name: input.full_name.trim(),
      institution: toNullable(input.institution),
      subject: input.subject.trim(),
      school_name: toNullable(input.school_name),
      school_address: toNullable(input.school_address),
      teacher_nip: toNullable(input.teacher_nip),
      principal_name: toNullable(input.principal_name),
    })
    .eq("id", userId)
    .select(PROFILE_COLUMNS)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data as ProfileRecord | null;
}
