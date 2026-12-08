import "server-only";
import { createClient } from "@/lib/supabase/server";

export type OwnPayment = { reference: string; amount: number; paidOn: string; status: "submitted" | "verified" | "rejected"; reason: string | null };
export type PaymentState = { kind: "found"; payment: OwnPayment } | { kind: "none" } | { kind: "unavailable" } | { kind: "error" };

/** The caller's latest receipt. "unavailable": migration 0022 is not applied, so no upload is offered. */
export async function getOwnPayment(): Promise<PaymentState> {
  const { data, error } = await (await createClient()).rpc("get_my_payment");
  if (error) return ["PGRST202", "42883"].includes(error.code ?? "") ? { kind: "unavailable" } : { kind: "error" };
  const p = data as Record<string, unknown> | null;
  if (!p || typeof p.status !== "string") return { kind: "none" };
  return { kind: "found", payment: { reference: String(p.transaction_ref), amount: Number(p.amount_tzs), paidOn: String(p.paid_on), status: p.status as OwnPayment["status"], reason: typeof p.reject_reason === "string" ? p.reject_reason : null } };
}
