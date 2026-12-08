import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MemberDashboard } from "@/components/member/dashboard/MemberDashboard";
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
  const { user, membership } = await requireMember(lang);
  if (membership.kind !== "active") return null; // the layout shows the error
  const matrix = membership.entitlements.length > 0 || membership.category ? await getApprovedMatrix() : null;
  const notifications = await getMyNotifications("all", 3);
  const profile = await getOwnProfile(user.id);
  return <MemberDashboard lang={lang} membership={membership} matrix={matrix} notifications={notifications} dict={getDictionary(lang).portal} name={profile?.full_name ?? user.email ?? ""} />;
}
