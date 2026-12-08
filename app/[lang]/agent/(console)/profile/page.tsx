import type { Metadata } from "next";
import { notFound } from "next/navigation";
import styles from "@/components/member/Member.module.css";
import { PhotoCard } from "@/components/member/profile/PhotoCard";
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
  const d = getDictionary(lang).portal;
  const name = (await getOwnProfile(user.id))?.full_name ?? user.email ?? "";
  return (
    <>
      <h1 className={styles.title}>{d.nav.profile}</h1>
      <PhotoCard userId={user.id} name={name} p={d.profilePage} />
    </>
  );
}
