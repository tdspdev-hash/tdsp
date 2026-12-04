import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Bell } from "lucide-react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { SignOutButton } from "@/components/account/SignOutButton";
import { AccountMenu } from "@/components/member/AccountMenu";
import styles from "@/components/member/Member.module.css";
import { SupportCard } from "@/components/member/dashboard/SupportCard";
import { MemberBottomNav } from "@/components/member/MemberBottomNav";
import { MemberNav } from "@/components/member/MemberNav";
import { memberPath } from "@/components/member/sections";
import { requireMember } from "@/lib/auth/member";
import { getMyNotificationCounts } from "@/lib/data/notifications";
import { getOwnProfile } from "@/lib/data/profile";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";

// Depends on the visitor's session: never prerender or cache.
export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

type Props = { children: React.ReactNode; params: Promise<{ lang: string }> };

/**
 * The member portal's own shell: header, navigation, content and a minimal footer. It
 * replaces the public header, footer and bottom bar (see components/SiteShell.tsx).
 */
export default async function MemberLayout({ children, params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { user, membership } = await requireMember(lang);
  const dict = getDictionary(lang);
  const d = dict.portal;
  const websiteHref = `/${lang}`;

  const header = (right: React.ReactNode) => (
    <header className={styles.topbar}>
      <div className={`containerWide ${styles.topbarInner}`}>
        <Link href={memberPath(lang, "dashboard")} className={styles.brand}>
          <Image src="/tdsp-logo.png" alt="" width={44} height={44} className={styles.logo} priority />
          <span className={styles.brandText}>
            <strong>TDSP</strong>
            <small>{d.title}</small>
          </span>
        </Link>
        {right}
      </div>
    </header>
  );

  const footer = (
    <footer className={styles.footer}>
      <div className={`containerWide ${styles.footerInner}`}>
        <p>
          {dict.meta.orgName} &middot; &copy; {dict.footer.rights}
        </p>
        <Link href={websiteHref}>{d.backToSite}</Link>
      </div>
    </footer>
  );

  // Membership unknown: show only the error, no navigation and no member data.
  if (membership.kind === "error") {
    return (
      <>
        {header(<LanguageSwitcher lang={lang} label={dict.nav.language} variant="compact" />)}
        <main id="main" className={`containerWide ${styles.shell}`}>
          <div className={styles.errorRow}>
            <p role="alert" className={styles.who}>{d.checkFailed}</p>
            <SignOutButton label={dict.accountPage.signOut} />
          </div>
        </main>
        {footer}
      </>
    );
  }

  const profile = await getOwnProfile(user.id);
  const notifs = await getMyNotificationCounts();
  const unread = notifs.kind === "available" ? notifs.value.unread : 0;
  const name = profile?.full_name ?? user.email ?? "";

  return (
    <div className={styles.page}>
      {header(
        <div className={styles.tools}>
          <p className={styles.who}>
            <small>{d.welcome}</small>
            <strong>{name}</strong>
          </p>
          <LanguageSwitcher lang={lang} label={dict.nav.language} variant="compact" />
          <Link href={memberPath(lang, "notifications")} className={`${styles.iconButton} ${styles.bell}`} aria-label={d.nav.notifications}>
            <Bell size={20} aria-hidden="true" />
            {unread > 0 && <span className={styles.bellDot} aria-hidden="true">{unread > 99 ? "99+" : unread}</span>}
          </Link>
          <AccountMenu
            label={d.accountMenu}
            name={name}
            settingsHref={memberPath(lang, "settings")}
            settingsLabel={d.nav.settings}
            websiteHref={websiteHref}
            websiteLabel={d.backToSite}
            signOutLabel={dict.accountPage.signOut}
          />
        </div>,
      )}
      <div className={`containerWide ${styles.shell}`}>
        <div className={styles.side}>
          <MemberNav lang={lang} dict={{ navLabel: d.navLabel, nav: d.nav }} unread={unread} />
          <SupportCard dict={d.dash} placement="sidebar" />
        </div>
        <main id="main" className={styles.body}>{children}</main>
      </div>
      {footer}
      <MemberBottomNav lang={lang as Locale} nav={dict.nav} portal={d} />
    </div>
  );
}
