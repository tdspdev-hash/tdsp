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
import { DrawerToggle } from "@/components/member/layout/DrawerToggle";
import { MemberSidebar } from "@/components/member/layout/MemberSidebar";
import sb from "@/components/member/layout/MemberSidebar.module.css";
import { memberPath } from "@/components/member/sections";
import { agentPath } from "@/lib/agent/config";
import { getAgentState } from "@/lib/data/agent";
import { lockedFeatures } from "@/lib/auth/features";
import { demoDataOn } from "@/lib/demo-data";
import { requireMember } from "@/lib/auth/member";
import { getMyNotificationCounts } from "@/lib/data/notifications";
import { getOwnAvatar } from "@/lib/data/avatar";
import { getOwnProfile } from "@/lib/data/profile";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";

// Depends on the visitor's session: never prerender or cache.
/** Sections whose pages show isolated demo data in design mode (never in production): no padlock while that data is on. */
const DEMO_OPEN = [["markets", "MARKETS"], ["training", "TRAINING"], ["documents", "DOCUMENTS"]] as const;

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
  const { user, membership } = await requireMember(lang, { allowFree: true });
  const dict = getDictionary(lang);
  const d = dict.portal;
  const websiteHref = `/${lang}`;

  const header = (right: React.ReactNode, drawer = false) => (
    <header className={styles.topbar}>
      <div className={`containerWide ${styles.topbarInner}`}>
        {drawer && <DrawerToggle label={d.sidebar.open} />}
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
  const avatarUrl = (await getOwnAvatar(user.id))?.url ?? null;
  const agent = await getAgentState();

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
            role={membership.kind === "active" && membership.category ? `${d.sidebar.profileLabel} · ${d.dash.categoryNames[membership.category]}` : d.sidebar.profileLabel}
            activeLabel={d.profilePage.accountActive}
            profileHref={memberPath(lang, "profile")}
            profileLabel={d.nav.profile}
            settingsHref={memberPath(lang, "settings")}
            settingsLabel={d.nav.settings}
            websiteHref={websiteHref}
            websiteLabel={d.backToSite}
            signOutLabel={dict.accountPage.signOut}
            avatarUrl={avatarUrl}
          />
        </div>,
        true,
      )}
      <div className={styles.frame}>
        <MemberSidebar lang={lang} dict={d} name={name} profileHref={memberPath(lang, "profile")} category={membership.kind === "active" && membership.category ? d.dash.categoryNames[membership.category] : null} unread={unread} locked={membership.kind === "active" || membership.kind === "free" ? lockedFeatures({ status: "active", entitlements: membership.kind === "active" ? membership.entitlements : [] }).filter((k) => !DEMO_OPEN.some(([key, f]) => key === k && demoDataOn(f))) : []} logoutLabel={d.sidebar.logout} collapseLabel={d.sidebar.menu} avatarUrl={avatarUrl}>
          {agent.status !== "none" && <Link href={agentPath(lang)} className={sb.agentLink}>{dict.agent.accountLink}</Link>}
          <div className={sb.support}><SupportCard dict={d.dash} placement="sidebar" /></div>
        </MemberSidebar>
        <div className={styles.content}>
          <div className={`containerWide ${styles.shell}`}>
            <main id="main" className={styles.body}>{children}</main>
          </div>
          {footer}
        </div>
      </div>
      <MemberBottomNav lang={lang as Locale} nav={dict.nav} portal={d} unread={unread} />
    </div>
  );
}
