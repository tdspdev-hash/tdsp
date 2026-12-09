import "server-only";
import { createClient } from "@/lib/supabase/server";
import { MEMBERSHIP_CATEGORY_KEYS, type MembershipCategoryKey } from "@/lib/membership/categories";
import type { Fee, Plan } from "@/lib/membership/fees";
export type { Fee, Plan } from "@/lib/membership/fees";

export type PaymentStatus = "submitted" | "verified" | "rejected";
/** One receipt. `joining` is the part of `amount` that is the one-time joining fee; `plan` is null for a joining-fee-only receipt. */
export type PaymentRow = { amount: number; joining: number; plan: Plan | null; category: MembershipCategoryKey | null; status: PaymentStatus; paidOn: string };
export type OwnPayment = PaymentRow & { reference: string; reason: string | null };
export type Billing = {
  state: "none" | "active" | "free" | "suspended" | "ended";
  joiningDue: boolean;
  joiningAmount: number;
  fees: Fee[];
  selection: { category: MembershipCategoryKey; plan: Plan } | null;
  payment: OwnPayment | null;
  history: PaymentRow[];
};
export type BillingState = { kind: "found"; billing: Billing } | { kind: "unavailable" } | { kind: "error" };

const isCat = (v: unknown): v is MembershipCategoryKey => (MEMBERSHIP_CATEGORY_KEYS as readonly string[]).includes(String(v));
const planOf = (v: unknown): Plan | null => (v === "yearly" || v === "monthly" ? v : null);
const row = (p: Record<string, unknown>): PaymentRow => ({
  amount: Number(p.amount_tzs), joining: Number(p.joining_tzs ?? 0), plan: planOf(p.plan), category: isCat(p.category) ? p.category : null,
  status: p.status as PaymentStatus, paidOn: String(p.paid_on),
});

/**
 * The caller's own billing picture in one database call (migration 0023): state, what is owed, the fee list, the saved package
 * selection, the latest receipt and the history. Amounts always come from the database, never from the browser.
 * "unavailable": the migration is not applied, so no payment or package screen is offered.
 */
export async function getOwnBilling(): Promise<BillingState> {
  const { data, error } = await (await createClient()).rpc("get_my_billing");
  if (error) return ["PGRST202", "42883"].includes(error.code ?? "") ? { kind: "unavailable" } : { kind: "error" };
  const b = data as Record<string, unknown> | null;
  if (!b || typeof b.state !== "string") return { kind: "error" };
  const fees = (Array.isArray(b.fees) ? b.fees : []).flatMap((f: Record<string, unknown>) =>
    (isCat(f.category) || f.category === "all") && ["yearly", "monthly", "joining"].includes(String(f.plan)) ? [{ category: f.category as Fee["category"], plan: f.plan as Fee["plan"], amount: Number(f.amount_tzs) }] : []);
  const sel = b.selection as Record<string, unknown> | null;
  const p = b.payment as Record<string, unknown> | null;
  return {
    kind: "found",
    billing: {
      state: b.state as Billing["state"],
      joiningDue: b.joining_due === true,
      joiningAmount: Number(b.joining_tzs ?? 0),
      fees,
      selection: sel && isCat(sel.category) && planOf(sel.plan) ? { category: sel.category, plan: planOf(sel.plan)! } : null,
      payment: p && typeof p.status === "string" ? { ...row(p), reference: String(p.transaction_ref), reason: typeof p.reject_reason === "string" ? p.reject_reason : null } : null,
      history: (Array.isArray(b.history) ? b.history : []).map((h: Record<string, unknown>) => row(h)),
    },
  };
}
