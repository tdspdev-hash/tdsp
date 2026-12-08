import { getCurrentUser } from "@/lib/auth/server";
import { getOwnMembership } from "@/lib/data/membership";
import { getOwnProfile } from "@/lib/data/profile";
import { isLocale } from "@/lib/i18n/config";
import { approvalPdf } from "@/lib/pdf/approval";

/** The member's own approval document. Active members only; nothing is read from the address but the language. */
export async function GET(_request: Request, { params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const user = await getCurrentUser();
  if (!isLocale(lang) || !user) return new Response(null, { status: 404 });
  const membership = await getOwnMembership(user.id);
  const profile = await getOwnProfile(user.id);
  if (membership.kind !== "active" || !profile) return new Response(null, { status: 404 });
  const pdf = approvalPdf(lang, { name: profile.full_name, memberNumber: membership.memberNumber, approvedAt: membership.approvedAt });
  return new Response(new Uint8Array(pdf), {
    headers: { "content-type": "application/pdf", "content-disposition": 'attachment; filename="uthibitisho-wa-uanachama.pdf"', "cache-control": "private, no-store" },
  });
}
