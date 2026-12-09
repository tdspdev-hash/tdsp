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
