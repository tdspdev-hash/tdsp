import "server-only";
import { createClient } from "@/lib/supabase/server";

export type PaymentReceipt = {
  number: string;
  name: string;
  email: string | null;
  memberNumber: string | null;
  reference: string;
  amount: number;
  joining: number;
  plan: "yearly" | "monthly" | null;
  category: "kawaida" | "hai" | "premium" | null;
  paidOn: string;
  verifiedAt: string;
};

/** One verified payment's receipt facts. The database returns nothing unless the signed-in person may verify payments (0045). */
export async function getPaymentReceipt(paymentId: string): Promise<PaymentReceipt | null> {
  const { data } = await (await createClient()).rpc("staff_payment_receipt", { p_payment: paymentId });
  const r = data?.[0];
  if (!r) return null;
  return {
    number: r.receipt_number, name: r.full_name, email: r.email, memberNumber: r.member_number, reference: r.reference,
    amount: r.amount_tzs, joining: r.joining_tzs, plan: r.plan, category: r.category, paidOn: r.paid_on, verifiedAt: r.verified_at,
  };
}
