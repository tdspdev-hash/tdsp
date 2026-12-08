import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { MembershipState } from "@/lib/data/membership";

/**
 * When the member's own application was reviewed (null when unknown or unreadable).
 * Filtered by the verified user id; only the member's own timestamp is read, never reviewer ids or notes.
 */
export const getOwnReviewedAt = cache(async (userId: string): Promise<string | null> => {
  const { data, error } = await (await createClient())
    .from("membership_applications")
    .select("reviewed_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return error || !data ? null : data.reviewed_at;
});

export type JourneyKey = "applied" | "reviewed" | "approved" | "active";
export type JourneyStep = { key: JourneyKey; done: boolean; date: string | null };

/**
 * A stage counts as done only when a stored record supports it: a timestamp for applied, reviewed and approved.
 * "Active" is the membership status itself (this page is only reachable for an active membership); it has no date of its own.
 */
export function buildJourney(m: Extract<MembershipState, { kind: "active" }>, reviewedAt: string | null): JourneyStep[] {
  return [
    { key: "applied", done: !!m.appliedAt, date: m.appliedAt },
    { key: "reviewed", done: !!reviewedAt, date: reviewedAt },
    { key: "approved", done: !!m.approvedAt, date: m.approvedAt || null },
    { key: "active", done: true, date: null },
  ];
}
