import { MEMBERSHIP_CATEGORY_KEYS, type MembershipCategoryKey } from "./categories";

/**
 * Entitlements: what an ACTIVE member's approved subscription category lets them use. Configuration lives in the
 * database (migration 0005, prepared, not applied); the browser only DISPLAYS what the server returns. Every feature
 * must also be enforced server-side (database function or policy using private.member_has_entitlement), never by
 * hiding a button. Nothing here is a TDSP-approved benefit: the keys are PROPOSED technical keys, and a mapping grants
 * nothing until TDSP approves it (decision D14 and the benefits matrix, doc 28).
 */
export const ENTITLEMENT_KEYS = [
  "member.profile",
  "member.resources.basic",
  "member.resources.advanced",
  "member.training.general",
  "member.training.priority",
  "member.opportunities.general",
  "member.opportunities.priority",
  "member.professional_advice",
  "member.market_links",
  "member.business_support",
  "member.premium_services",
] as const;
export type EntitlementKey = (typeof ENTITLEMENT_KEYS)[number];

/** "free": an approved member with no active package (never bought one, or the package ended after its 3-day grace). */
export type MemberStatus = "none" | "active" | "free" | "suspended" | "ended" | "expired";
export type LimitPeriod = "day" | "week" | "month" | "year";

export type Entitlement = {
  key: string;
  access: "unlimited" | "limited";
  usageLimit: number | null;
  limitPeriod: LimitPeriod | null;
};

export type MemberAccess = {
  status: MemberStatus;
  memberNumber: string | null;
  category: MembershipCategoryKey | null;
  validFrom: string | null;
  validUntil: string | null;
  approvedAt: string | null;
  appliedAt: string | null;
  /** Package and billing (migration 0023). `package` is the last bought package, also when it has ended. */
  package: MembershipCategoryKey | null;
  billingCycle: "yearly" | "monthly" | null;
  selectedCategory: MembershipCategoryKey | null;
  selectedPlan: "yearly" | "monthly" | null;
  lapsed: boolean;
  inGrace: boolean;
  graceUntil: string | null;
  entitlements: Entitlement[];
};

const STATUSES: readonly string[] = ["none", "active", "free", "suspended", "ended", "expired"];
const cat = (v: unknown) => ((MEMBERSHIP_CATEGORY_KEYS as readonly string[]).includes(String(v)) ? (v as MembershipCategoryKey) : null);
const plan = (v: unknown) => (v === "yearly" || v === "monthly" ? v : null);
const PERIODS: readonly string[] = ["day", "week", "month", "year"];
const str = (v: unknown) => (typeof v === "string" && v ? v : null);

/** Defensive parse of the get_my_member_access JSON. Anything unexpected is "no access" (null), never a guess. */
export function parseMemberAccess(raw: unknown): MemberAccess | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.status !== "string" || !STATUSES.includes(r.status)) return null;
  const category = (MEMBERSHIP_CATEGORY_KEYS as readonly string[]).includes(String(r.category)) ? (r.category as MembershipCategoryKey) : null;
  const list = Array.isArray(r.entitlements) ? r.entitlements : [];
  const entitlements: Entitlement[] = list.flatMap((e) => {
    if (!e || typeof e !== "object") return [];
    const x = e as Record<string, unknown>;
    if (typeof x.key !== "string" || (x.access !== "unlimited" && x.access !== "limited")) return [];
    return [{
      key: x.key,
      access: x.access,
      usageLimit: typeof x.usage_limit === "number" ? x.usage_limit : null,
      limitPeriod: PERIODS.includes(String(x.limit_period)) ? (x.limit_period as LimitPeriod) : null,
    }];
  });
  return {
    status: r.status as MemberStatus,
    memberNumber: str(r.member_number),
    category,
    validFrom: str(r.valid_from),
    validUntil: str(r.valid_until),
    approvedAt: str(r.approved_at),
    appliedAt: str(r.applied_at),
    package: cat(r.package),
    billingCycle: plan(r.billing_cycle),
    selectedCategory: cat(r.selected_category),
    selectedPlan: plan(r.selected_plan),
    lapsed: r.lapsed === true,
    inGrace: r.in_grace === true,
    graceUntil: str(r.grace_until),
    entitlements: r.status === "active" ? entitlements : [], // a non-active membership holds nothing
  };
}

/** Display/guard helper for server components. The database re-checks every real operation. */
export function hasEntitlement(access: Pick<MemberAccess, "status" | "entitlements">, key: string): boolean {
  return access.status === "active" && access.entitlements.some((e) => e.key === key);
}

export type MatrixRow = { category: MembershipCategoryKey; key: string; access: "unlimited" | "limited"; usageLimit: number | null; limitPeriod: LimitPeriod | null };

export const categoryRank = (c: MembershipCategoryKey) => MEMBERSHIP_CATEGORY_KEYS.indexOf(c);

/** Approved entitlements that only a HIGHER category than `mine` holds (for "included in higher categories"). */
export function higherCategoryOnly(mine: MembershipCategoryKey, held: Entitlement[], matrix: MatrixRow[]): MatrixRow[] {
  const have = new Set(held.map((e) => e.key));
  return matrix.filter((m) => categoryRank(m.category) > categoryRank(mine) && !have.has(m.key));
}
