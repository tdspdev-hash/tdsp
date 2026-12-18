import "server-only";
import { createClient } from "@/lib/supabase/server";

export type ApplicantStatus = { dob: boolean; id: boolean; photo: boolean; idDoc: boolean };

/**
 * Whether each administrative item is on file for the signed-in person (never the values). null when it cannot be read:
 * callers then fall back to the client card, which asks only for what the server says is missing.
 */
export async function getOwnApplicantStatus(): Promise<ApplicantStatus | null> {
  try {
    const supabase = await createClient();
    const [priv, doc] = await Promise.all([supabase.rpc("get_my_private_status"), supabase.rpc("get_my_id_document_status" as never)]);
    if (priv.error || !Array.isArray(priv.data) || !priv.data[0]) return null;
    const r = priv.data[0] as { has_date_of_birth: boolean; has_identification: boolean; has_photo: boolean };
    return { dob: !!r.has_date_of_birth, id: !!r.has_identification, photo: !!r.has_photo, idDoc: doc.error ? true : doc.data === true };
  } catch {
    return null;
  }
}
