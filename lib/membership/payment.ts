import { createClient } from "@/lib/supabase/client";

/** Payment receipt rules (migration 0022). The bucket enforces the same type and size limits. */
export const RECEIPT_TYPES: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" };
export const RECEIPT_MAX_BYTES = 5 * 1024 * 1024;

export type ReceiptError = "fields" | "file" | "reference_used" | "payment_exists" | "invalid_date" | "no_open_application" | "error";

export async function submitReceipt(userId: string, input: { reference: string; amount: number; paidOn: string; file: File }): Promise<ReceiptError | null> {
  const supabase = createClient();
  const path = `${userId}/${crypto.randomUUID()}.${RECEIPT_TYPES[input.file.type]}`;
  const upload = await supabase.storage.from("payment-receipts").upload(path, input.file, { contentType: input.file.type });
  if (upload.error) return "error";
  const { error } = await supabase.rpc("submit_membership_payment", { p_ref: input.reference, p_amount: input.amount, p_paid_on: input.paidOn, p_path: path });
  if (!error) return null;
  return (["reference_used", "payment_exists", "invalid_date", "no_open_application"] as const).find((k) => error.message.includes(k)) ?? "error";
}
