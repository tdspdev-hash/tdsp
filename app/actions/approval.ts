"use server";

import { getCurrentUser } from "@/lib/auth/server";
import { defaultLocale } from "@/lib/i18n/config";
import { approvalEmail } from "@/lib/mail/templates";
import { sendMail, type MailResult } from "@/lib/mail/send";
import { approvalPdf } from "@/lib/pdf/approval";
import { createClient } from "@/lib/supabase/server";

/**
 * Emails the new member their approval document. Only for an admin or the staff member who approved, and only for a
 * membership that really exists.
 * The address comes from the database, never from the browser. A failed email does not undo the approval.
 */
export async function sendApprovalNotice(applicationId: string): Promise<MailResult | "forbidden"> {
  const user = await getCurrentUser();
  if (!user) return "forbidden";
  // The database returns a row only to the person who approved this membership, or to an admin (0044).
  const { data } = await (await createClient()).rpc("staff_approval_notice", { p_application: applicationId });
  const row = data?.[0];
  if (!row?.email) return "failed";

  const facts = { name: row.full_name, memberNumber: row.member_number, approvedAt: row.approved_at };
  // The applicant's language is not recorded, so the platform default is used.
  return sendMail({
    to: row.email,
    ...approvalEmail(defaultLocale, facts),
    attachments: [{ filename: "tdsp-membership-confirmation.pdf", content: approvalPdf(defaultLocale, facts).toString("base64"), contentType: "application/pdf" }],
  });
}
