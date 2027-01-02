import { createClient } from "@/lib/supabase/client";
import type { MembershipCategoryKey } from "@/lib/membership/categories";

/**
 * The database function has NO default values, and the data service matches a function by the argument names it is given,
 * so every argument must be sent: a missing p_plan / p_category (JSON drops `undefined`) makes the call fail with "function not
 * found". Always send null explicitly. (Found 10 Dec 2026 on the live site: the joining-fee receipt could not be sent.)
 */
/** Payment receipt rules (migrations 0022 and 0023). The bucket enforces the same type and size limits. */
export const RECEIPT_TYPES: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" };
export const RECEIPT_MAX_BYTES = 5 * 1024 * 1024;

export type ReceiptError = "fields" | "file" | "reference_used" | "payment_exists" | "invalid_date" | "no_open_application" | "package_required" | "error";
export type ReceiptDraft = { reference: string; paidOn: string; file: File | null };
export const EMPTY_RECEIPT: ReceiptDraft = { reference: "", paidOn: "", file: null };
/** "empty" means the person will send the receipt later; otherwise every part must be valid before anything is sent. */
export function checkReceipt({ reference, paidOn, file }: ReceiptDraft): "empty" | "ok" | "fields" | "file" {
  if (!reference.trim() && !paidOn && !file) return "empty";
  if (reference.trim().length < 4 || !paidOn) return "fields";
  return !file || !RECEIPT_TYPES[file.type] || file.size === 0 || file.size > RECEIPT_MAX_BYTES ? "file" : "ok";
}
/** Set when the receipt chosen at sign-up could not be sent, so the account page can say so. */
export const RECEIPT_FAILED_KEY = "tdsp-receipt-failed";

export type SelectError = "payment_exists" | "not_a_member" | "error";

/**
 * Sends a receipt. The AMOUNT is never sent: the database works it out from its fee table (joining fee for an applicant,
 * the saved or given package for a member). `package` is omitted for the joining fee and for the member's saved selection.
 */
export async function submitReceipt(userId: string, input: { reference: string; paidOn: string; file: File; package?: { category: MembershipCategoryKey; plan: "yearly" | "monthly" } }): Promise<ReceiptError | null> {
  const supabase = createClient();
  const path = `${userId}/${crypto.randomUUID()}.${RECEIPT_TYPES[input.file.type]}`;
  const upload = await supabase.storage.from("payment-receipts").upload(path, input.file, { contentType: input.file.type });
  if (upload.error) return "error";
  const { error } = await supabase.rpc("submit_membership_payment", { p_ref: input.reference, p_plan: input.package?.plan ?? null, p_category: input.package?.category ?? null, p_paid_on: input.paidOn, p_path: path });
  if (!error) return null;
  return (["reference_used", "payment_exists", "invalid_date", "no_open_application", "package_required"] as const).find((k) => error.message.includes(k)) ?? "error";
}

/** "Pay later": saves the chosen package. No payment is created and nothing is activated or charged. */
export async function selectPackage(category: MembershipCategoryKey, plan: "yearly" | "monthly"): Promise<SelectError | null> {
  const { error } = await createClient().rpc("select_my_package", { p_category: category, p_plan: plan });
  if (!error) return null;
  return (["payment_exists", "not_a_member"] as const).find((k) => error.message.includes(k)) ?? "error";
}
