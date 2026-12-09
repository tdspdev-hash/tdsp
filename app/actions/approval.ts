"use server";

import { getCurrentUser } from "@/lib/auth/server";
import { defaultLocale } from "@/lib/i18n/config";
import { approvalEmail } from "@/lib/mail/templates";
import { sendMail, type MailResult } from "@/lib/mail/send";
import { approvalPdf } from "@/lib/pdf/approval";
import { createClient } from "@/lib/supabase/server";

/**
 * Emails the new member their approval document. Admins only, and only for a membership that really exists.
 * The address comes from the database, never from the browser. A failed email does not undo the approval.
 */
export async function sendApprovalNotice(applicationId: string): Promise<MailResult | "forbidden"> {
  const user = await getCurrentUser();
  if (!user) return "forbidden";
  const supabase = await createClient();
  const roles = await supabase.from("user_roles").select("role").eq("user_id", user.id);
  if (!roles.data?.some((r) => ["admin", "super_admin"].includes(r.role as string))) return "forbidden";

  const membership = await supabase.from("memberships").select("member_number, approved_at").eq("application_id", applicationId).maybeSingle();
  const application = await supabase.from("membership_applications").select("full_name, email").eq("id", applicationId).maybeSingle();
  if (!membership.data || !application.data?.email) return "failed";

  const facts = { name: application.data.full_name, memberNumber: membership.data.member_number, approvedAt: membership.data.approved_at };
  // The applicant's language is not recorded, so the platform default is used.
  return sendMail({
    to: application.data.email,
    ...approvalEmail(defaultLocale, facts),
    attachments: [{ filename: "tdsp-membership-confirmation.pdf", content: approvalPdf(defaultLocale, facts).toString("base64"), contentType: "application/pdf" }],
  });
}
