import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { parseMemberAccess, type Entitlement, type MatrixRow, type MemberStatus } from "@/lib/membership/entitlements";
import { MEMBERSHIP_CATEGORY_KEYS, type MembershipCategoryKey } from "@/lib/membership/categories";

export type MembershipState =
  | {
      kind: "active";
      memberNumber: string;
      approvedAt: string;
      category: "kawaida" | "hai" | "premium" | null;
      appliedAt: string | null;
      /** From migration 0005. Empty until the migration is applied and TDSP approves mappings. */
      entitlements: Entitlement[];
      validUntil: string | null;
      /** Package billing (migration 0023): inside the 3-day grace period after the end date, benefits still apply. */
      billingCycle: "yearly" | "monthly" | null;
      inGrace: boolean;
      graceUntil: string | null;
    }
  /**
   * An approved member with no active package (migration 0023): the limited dashboard only. Never a package benefit.
   * `lapsed` = had a package that ended after its 3-day grace.
   */
  | {
      kind: "free";
      memberNumber: string;
      package: MembershipCategoryKey | null;
      lapsed: boolean;
      validUntil: string | null;
      selectedCategory: MembershipCategoryKey | null;
      selectedPlan: "yearly" | "monthly" | null;
    }
  /** A membership exists but is not usable: suspended or ended. No member features. */
  | { kind: "inactive"; status: Exclude<MemberStatus, "none" | "active" | "free">; memberNumber: string | null; validUntil: string | null }
  | { kind: "none" }
  | { kind: "error" };

/** The server's access answer (get_my_member_access, or the same shape for an agent's assigned person). */
export function toMembershipState(raw: unknown): MembershipState {
  const a = parseMemberAccess(raw);
  if (!a) return { kind: "error" };
  if (a.status === "none") return { kind: "none" };
  if (a.status === "free") {
    return { kind: "free", memberNumber: a.memberNumber ?? "", package: a.package, lapsed: a.lapsed, validUntil: a.validUntil, selectedCategory: a.selectedCategory, selectedPlan: a.selectedPlan };
  }
  if (a.status === "expired") return { kind: "inactive", status: "expired", memberNumber: a.memberNumber, validUntil: a.validUntil };
  if (a.status !== "active") return { kind: "inactive", status: a.status, memberNumber: a.memberNumber, validUntil: a.validUntil };
  return {
    kind: "active",
    memberNumber: a.memberNumber ?? "",
    approvedAt: a.approvedAt ?? "",
    category: a.category,
    appliedAt: a.appliedAt,
    entitlements: a.entitlements,
    validUntil: a.validUntil,
    billingCycle: a.billingCycle,
    inGrace: a.inGrace,
    graceUntil: a.graceUntil,
  };
}

/** "Table not found" codes: migration 0002 is not applied, so nobody is a member. */
const NO_TABLE = ["PGRST205", "42P01"];

/**
 * The signed-in user's ACTIVE membership. This, not having an account, makes someone a member.
 * Always filtered by the user id from the verified session: admins may read every row under RLS.
 * "error" means the answer is unknown, and callers must not grant access on it.
 */
export const getOwnMembership = cache(async (userId: string): Promise<MembershipState> => {
  const supabase = await createClient();

  // Preferred source (migration 0005): one server-side function that computes status, category, expiry and
  // approved entitlements for the caller. If it does not exist yet, fall back to the original query below.
  const rpc = await supabase.rpc("get_my_member_access");
  if (!rpc.error) {
    return toMembershipState(rpc.data);
  }
  if (!["PGRST202", "42883"].includes(rpc.error.code ?? "")) return { kind: "error" };

  const { data, error } = await supabase
    .from("memberships")
    .select("member_number, approved_at, application_id")
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();
  if (error) return NO_TABLE.includes(error.code) ? { kind: "none" } : { kind: "error" };
  if (!data) return { kind: "none" };

  const { data: application } = await supabase
    .from("membership_applications")
    .select("requested_category, created_at")
    .eq("id", data.application_id)
    .eq("user_id", userId)
    .maybeSingle();

  return {
    kind: "active",
    memberNumber: data.member_number,
    approvedAt: data.approved_at,
    category: application?.requested_category ?? null,
    appliedAt: application?.created_at ?? null,
    entitlements: [],
    validUntil: null,
    billingCycle: null,
    inGrace: false,
    graceUntil: null,
  };
});

/** The approved category matrix (members only). null when it cannot be read; callers then show nothing extra. */
export const getApprovedMatrix = cache(async (): Promise<MatrixRow[] | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_approved_entitlement_matrix");
  if (error || !Array.isArray(data)) return null;
  return data.flatMap((r: Record<string, unknown>) =>
    (MEMBERSHIP_CATEGORY_KEYS as readonly string[]).includes(String(r.category)) && typeof r.entitlement_key === "string" && (r.access === "unlimited" || r.access === "limited")
      ? [{ category: r.category as MembershipCategoryKey, key: r.entitlement_key, access: r.access, usageLimit: typeof r.usage_limit === "number" ? r.usage_limit : null, limitPeriod: (r.limit_period as MatrixRow["limitPeriod"]) ?? null }]
      : [],
  );
});
