"use server";

import { createHmac, randomInt } from "node:crypto";
import { getCurrentUser } from "@/lib/auth/server";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getAdminClient } from "@/lib/supabase/admin";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { CODE_MINUTES, codeEmail, type CodePurpose } from "@/lib/mail/templates";
import { sendMail } from "@/lib/mail/send";

/**
 * Email codes owned by TDSP (migration 0019). Supabase's own email confirmation is switched off, so these
 * server actions are the only way an email becomes verified. The code is generated here, emailed through TDSP's
 * SMTP, and only an HMAC of it is stored. Nothing here returns or logs a code, a hash or a secret.
 */
export type CodeActionResult =
  | { status: "ok" }
  | { status: "not_configured" }
  | { status: "unauthenticated" }
  | { status: "invalid_code" }
  | { status: "rate_limited" }
  | { status: "mail_failed" }
  | { status: "error" };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE = /^\d{6}$/;

const hash = (userId: string, purpose: CodePurpose, code: string) => createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").update(`${userId}:${purpose}:${code}`).digest("hex");

/** Issues a code for one account and emails it. */
async function issueAndSend(userId: string, to: string, purpose: CodePurpose, lang: Locale): Promise<CodeActionResult> {
  const admin = getAdminClient();
  if (!admin) return { status: "not_configured" };
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const { error } = await admin.rpc("issue_email_code", { p_user: userId, p_purpose: purpose, p_hash: hash(userId, purpose, code), p_ttl_seconds: CODE_MINUTES * 60 });
  if (error) return error.code === "54000" ? { status: "rate_limited" } : { status: "error" };
  const sent = await sendMail({ to, ...codeEmail(lang, purpose, code) });
  return sent === "sent" ? { status: "ok" } : sent === "not_configured" ? { status: "not_configured" } : { status: "mail_failed" };
}

/** Sign-up and "verify later": sends a code to the signed-in person's own email. */
export async function sendSignupCodeAction(lang: string): Promise<CodeActionResult> {
  if (!getSupabaseEnv() || !isLocale(lang)) return { status: "not_configured" };
  const user = await getCurrentUser();
  if (!user?.email) return { status: "unauthenticated" };
  return issueAndSend(user.id, user.email, "signup", lang);
}

/** Checks the code for the signed-in person. Wrong, expired, used and locked codes all look the same. */
export async function verifySignupCodeAction(code: string): Promise<CodeActionResult> {
  if (!getSupabaseEnv()) return { status: "not_configured" };
  if (!CODE.test(code)) return { status: "invalid_code" };
  const user = await getCurrentUser();
  if (!user) return { status: "unauthenticated" };
  const admin = getAdminClient();
  if (!admin) return { status: "not_configured" };
  const { data, error } = await admin.rpc("consume_email_code", { p_user: user.id, p_purpose: "signup", p_hash: hash(user.id, "signup", code) });
  if (error) return { status: "error" };
  return data === "ok" ? { status: "ok" } : { status: "invalid_code" };
}

/** Forgot password step 1. The reply is the same whether or not the address has an account. */
export async function sendRecoveryCodeAction(email: string, lang: string): Promise<CodeActionResult> {
  if (!getSupabaseEnv() || !isLocale(lang)) return { status: "not_configured" };
  const address = email.trim().toLowerCase();
  if (!EMAIL.test(address)) return { status: "invalid_code" };
  const admin = getAdminClient();
  if (!admin) return { status: "not_configured" };
  const { data: userId } = await admin.rpc("find_user_id_by_email", { p_email: address });
  if (typeof userId === "string") {
    const r = await issueAndSend(userId, address, "recovery", lang);
    if (r.status === "not_configured") return r;
    // The visitor is told the same thing either way, so a failed send must show up in the server log (no address, no code).
    if (r.status !== "ok") console.error("Recovery code email was not sent:", r.status);
  }
  return { status: "ok" };
}

/** Forgot password step 2: a correct code lets the person choose a new password, set by the server. */
export async function resetPasswordWithCodeAction(email: string, code: string, newPassword: string): Promise<CodeActionResult> {
  if (!getSupabaseEnv()) return { status: "not_configured" };
  const address = email.trim().toLowerCase();
  if (!EMAIL.test(address) || !CODE.test(code)) return { status: "invalid_code" };
  if (newPassword.length < 8 || newPassword.length > 72) return { status: "error" };
  const admin = getAdminClient();
  if (!admin) return { status: "not_configured" };
  const { data: userId } = await admin.rpc("find_user_id_by_email", { p_email: address });
  if (typeof userId !== "string") return { status: "invalid_code" };
  const { data, error } = await admin.rpc("consume_email_code", { p_user: userId, p_purpose: "recovery", p_hash: hash(userId, "recovery", code) });
  if (error) return { status: "error" };
  if (data !== "ok") return { status: "invalid_code" };
  const { error: updateError } = await admin.auth.admin.updateUserById(userId, { password: newPassword, email_confirm: true }); // a valid code proves the mailbox, and Supabase refuses sign-in for an address it never confirmed; TDSP's own email_verified_at is NOT set here
  return updateError ? { status: "error" } : { status: "ok" };
}
