import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProfileForm } from "@/components/account/ProfileForm";
import { Breadcrumb } from "@/components/Breadcrumb";
import { Alert } from "@/components/forms/Alert";
import pm from "@/components/member/Profile.module.css";
import { AccountCard } from "@/components/member/profile/AccountCard";
import { ProfileSummary } from "@/components/member/profile/ProfileSummary";
import styles from "@/components/member/Member.module.css";
import { memberPath } from "@/components/member/sections";
import { requireMember } from "@/lib/auth/member";
import { getOwnAvatar } from "@/lib/data/avatar";
import { getOwnProfile } from "@/lib/data/profile";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).portal.nav.profile } : {};
}


/** The member's own details: summary card, then the edit form. Only stored values are shown; empty ones say so. */
export default async function ProfilePage({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { user, membership } = await requireMember(lang);
  if (membership.kind !== "active") return null;
  const profile = await getOwnProfile(user.id);
  const avatar = await getOwnAvatar(user.id);
  const dict = getDictionary(lang);
  const m = dict.accountPage.member.profile;
  const p = dict.portal.profilePage;
  const category = membership.category ? dict.portal.dash.categoryNames[membership.category] : null;

  return (
    <>
      <div className={pm.crumb}>
        <Breadcrumb label={p.crumbLabel} items={[{ label: dict.portal.nav.dashboard, href: memberPath(lang, "dashboard") }, { label: dict.portal.nav.profile }]} />
      </div>
      <div className={pm.titleBlock}>
        <h1>{dict.portal.nav.profile}</h1>
        <p className={pm.sub}>{p.subtitle}</p>
      </div>
      {profile ? (
        <>
          <ProfileSummary userId={user.id} avatar={avatar} name={profile.full_name} email={user.email ?? null} category={category} memberNumber={membership.memberNumber} p={p} />
          <ProfileForm
            userId={user.id}
            profile={profile}
            dict={{ join: dict.join, form: dict.form, profile: m }}
            portal={{ title: p.basicTitle, intro: p.basicIntro, privacy: p.privacy, cancel: p.cancel }}
            aside={<AccountCard email={user.email ?? null} category={category} memberNumber={membership.memberNumber} p={p} />}
          />
        </>
      ) : (
        <section className={styles.card}>
          <Alert kind="error">{m.loadError}</Alert>
        </section>
      )}
    </>
  );
}
