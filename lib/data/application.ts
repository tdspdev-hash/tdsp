import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type ApplicationState =
  | {
      kind: "found";
      reference: string;
      status: "submitted" | "needs_correction" | "approved" | "rejected";
      note: string | null;
      createdAt: string;
      applicantType: string;
      requestedCategory: string | null;
    }
  | { kind: "none" }
  | { kind: "error" };

/** "Table not found": migration 0002 is not applied, so there is no application. */
const NO_TABLE = ["PGRST205", "42P01"];

/**
 * The signed-in user's latest membership application. Filtered by the verified user id (admins
 * may read every row under RLS) and lists its columns (reviewer ids are not readable by applicants).
 */
export const getOwnApplication = cache(async (userId: string): Promise<ApplicationState> => {
  const { data, error } = await (await createClient())
    .from("membership_applications")
    .select("reference, status, review_note, created_at, applicant_type, requested_category")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) return NO_TABLE.includes(error.code) ? { kind: "none" } : { kind: "error" };
  if (!data) return { kind: "none" };
  return { kind: "found", reference: data.reference, status: data.status, note: data.review_note, createdAt: data.created_at, applicantType: data.applicant_type, requestedCategory: data.requested_category };
});
