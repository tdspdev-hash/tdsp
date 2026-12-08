import "server-only";
import type { Database } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";

export type Profile = Pick<
  Database["public"]["Tables"]["profiles"]["Row"],
  "full_name" | "phone" | "gender" | "region" | "district" | "ward" | "village" | "occupation" | "participation_areas"
>;

/**
 * The signed-in user's own profile, or null if it could not be read.
 * Always filtered by id: staff may read other profiles under RLS.
 */
export async function getOwnProfile(userId: string): Promise<Profile | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("full_name, phone, gender, region, district, ward, village, occupation, participation_areas")
    .eq("id", userId)
    .maybeSingle();
  return error ? null : data;
}

/**
 * Whether the signed-in user's email is verified (migration 0019). true/false, or null when it cannot be read
 * (the column does not exist yet, or the read failed): callers must not show a "verify" prompt on null.
 */
export async function getOwnEmailVerified(userId: string): Promise<boolean | null> {
  const { data, error } = await (await createClient()).from("profiles").select("email_verified_at").eq("id", userId).maybeSingle();
  if (error || !data) return null;
  return Boolean(data.email_verified_at);
}
