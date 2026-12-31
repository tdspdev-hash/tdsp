import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { memberPath } from "@/components/member/sections";
import { shortDate } from "@/components/member/membership/format";
import { MemberDashboard } from "@/components/member/dashboard/MemberDashboard";
import { FreeHome } from "@/components/account/FreeHome";
import { requireMember } from "@/lib/auth/member";
import { getApprovedMatrix } from "@/lib/data/membership";
import { getOwnProfile } from "@/lib/data/profile";
import { getMyNotifications } from "@/lib/data/notifications";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).portal.nav.dashboard } : {};
}

/** One dashboard design for every category. Each member sees their own record and approved services only. */
export default async function DashboardPage({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { user, membership } = await requireMember(lang, { allowFree: true });
  if (membership.kind === "free") return <FreeHome lang={lang} userId={user.id} email={user.email ?? null} membership={membership} />;
  if (membership.kind !== "active") return null; // the layout shows the error
  const matrix = membership.entitlements.length > 0 || membership.category ? await getApprovedMatrix() : null;
  const notifications = await getMyNotifications("all", 3);
  const profile = await getOwnProfile(user.id);
  const grace = membership.inGrace && membership.validUntil ? getDictionary(lang).accountPage.member.free : null;
  return (
    <>
      {grace && membership.validUntil && membership.graceUntil && (
        <p role="status" data-testid="grace-banner"><strong>{grace.graceLine.replace("{date}", shortDate(lang, membership.validUntil)).replace("{until}", shortDate(lang, membership.graceUntil))}</strong> <Link href={memberPath(lang, "membership")}>{grace.renewLink}</Link></p>
      )}
      <MemberDashboard lang={lang} membership={membership} matrix={matrix} notifications={notifications} dict={getDictionary(lang).portal} name={profile?.full_name ?? user.email ?? ""} />
    </>
  );
}
