import "server-only";
import { createClient } from "@/lib/supabase/server";

/**
 * True when the signed-in person has no group/NGO details yet. False on any error, including a database without
 * migration 0038 (production today), so the form is only offered where it can be saved.
 */
export async function getOwnOrganisationMissing(): Promise<boolean> {
  const { data, error } = await (await createClient()).rpc("get_my_organisation" as never);
  return !error && data === null;
}
