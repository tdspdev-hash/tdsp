import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumb } from "@/components/Breadcrumb";
import { Alert } from "@/components/forms/Alert";
import pm from "@/components/member/Profile.module.css";
import styles from "@/components/member/Member.module.css";
import { memberPath } from "@/components/member/sections";
import { SettingsView } from "@/components/member/settings/SettingsView";
import { requireMember } from "@/lib/auth/member";
import { getOwnAvatar } from "@/lib/data/avatar";
import { getOwnProfile } from "@/lib/data/profile";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { contactPath } from "@/lib/navigation";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).portal.nav.settings } : {};
}

/** Mipangilio: the member's own account settings. Profile and password use the existing secure flows; the rest says what is not available. */
export default async function SettingsPage({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { user, membership } = await requireMember(lang);
  if (membership.kind !== "active") return null;
  const dict = getDictionary(lang);
  const d = dict.portal;
  const profile = await getOwnProfile(user.id);
  const avatarUrl = (await getOwnAvatar(user.id))?.url ?? null;

  return (
    <>
      <div className={pm.crumb}>
        <Breadcrumb label={d.settingsPage.crumbLabel} items={[{ label: d.nav.dashboard, href: memberPath(lang, "dashboard") }, { label: d.nav.settings }]} />
      </div>
      {profile ? (
        <SettingsView lang={lang} userId={user.id} email={user.email ?? ""} profile={profile} avatarUrl={avatarUrl} contactHref={contactPath(lang)} dict={dict} />
      ) : (
        <>
          <h1>{d.nav.settings}</h1>
          <section className={styles.card}><Alert kind="error">{dict.accountPage.member.profile.loadError}</Alert></section>
        </>
      )}
    </>
  );
}
