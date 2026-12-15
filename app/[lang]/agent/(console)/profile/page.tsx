import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumb } from "@/components/Breadcrumb";
import { PageBanner } from "@/components/staff/DashboardBlocks";
import staffStyles from "@/components/staff/Staff.module.css";
import { PhotoCard } from "@/components/member/profile/PhotoCard";
import { agentPath } from "@/lib/agent/config";
import { requireAgent } from "@/lib/auth/agent";
import { getOwnProfile } from "@/lib/data/profile";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).portal.nav.profile } : {};
}

/** The agent's own profile photo. The same photo shows on any other dashboard this account can open. */
export default async function AgentProfilePage({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { user } = await requireAgent(lang);
  const dict = getDictionary(lang);
  const d = dict.portal;
  const name = (await getOwnProfile(user.id))?.full_name ?? user.email ?? "";
  return (
    <>
      <div className={staffStyles.crumb}><Breadcrumb label={d.profilePage.crumbLabel} items={[{ label: dict.agent.nav.dashboard, href: agentPath(lang) }, { label: d.nav.profile }]} /></div>
      <PageBanner title={d.nav.profile} text={d.profilePage.subtitle} />
      <PhotoCard userId={user.id} name={name} p={d.profilePage} />
    </>
  );
}
