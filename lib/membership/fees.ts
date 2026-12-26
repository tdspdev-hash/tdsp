import type { MembershipCategoryKey } from "@/lib/membership/categories";

export type Plan = "yearly" | "monthly";
/** One line of the database fee list (migration 0023). The amounts live in the database, not in this code. */
export type Fee = { category: MembershipCategoryKey | "all"; plan: Plan | "joining"; amount: number };

/** Exact amount for a package, from the database fee list. Null when the fee is not set. */
export const packageFee = (fees: Fee[], category: MembershipCategoryKey, plan: Plan) => fees.find((f) => f.category === category && f.plan === plan)?.amount ?? null;
/** What a member pays over a year by paying monthly, and how much more that is than paying once. Null when a fee is missing. */
export function monthlyTotals(fees: Fee[], category: MembershipCategoryKey): { total: number; extra: number } | null {
  const m = packageFee(fees, category, "monthly");
  const y = packageFee(fees, category, "yearly");
  return m === null || y === null ? null : { total: m * 12, extra: m * 12 - y };
}
export const tsh = (n: number) => `TSh ${n.toLocaleString("en-US")}`;

/** Joining fee shown to people who have not signed in yet. The database fee table (migration 0023) is the authority; change both together. */
export const JOINING_FEE_TZS = 10_000;
/** One-time joining fee by applicant type (migration 0041); everyone else pays JOINING_FEE_TZS. Change both together. */
const ORGANISATION_JOINING_FEES_TZS: Record<string, number> = { group: 30_000, ngo: 50_000, company_institution: 100_000 };
export const joiningFeeFor = (applicantType: unknown) => ORGANISATION_JOINING_FEES_TZS[String(applicantType)] ?? JOINING_FEE_TZS;

/**
 * Package amounts shown on the join page, before anyone has signed in (the database cannot be read then). The database
 * fee table (migration 0023) is the authority; change both together. Confirmed by Ecky on 9 Dec 2026; TDSP's written
 * approval of the fee table is still outstanding (doc 14).
 */
export const PACKAGE_FEES_TZS = {
  kawaida: { yearly: 20_000, monthly: 2_000 },
  hai: { yearly: 50_000, monthly: 5_000 },
  premium: { yearly: 100_000, monthly: 10_000 },
} as const;
