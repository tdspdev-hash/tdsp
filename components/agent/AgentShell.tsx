import Image from "next/image";
import Link from "next/link";
import { AgentBottomNav } from "@/components/agent/AgentBottomNav";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { AccountMenu } from "@/components/member/AccountMenu";
import styles from "@/components/member/Member.module.css";
import { PortalFooter } from "@/components/member/PortalFooter";
import { SupportCard } from "@/components/member/dashboard/SupportCard";
import sb from "@/components/member/layout/MemberSidebar.module.css";
import { DrawerToggle } from "@/components/member/layout/DrawerToggle";
import { MemberSidebar } from "@/components/member/layout/MemberSidebar";
import { agentPath } from "@/lib/agent/config";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";

type Props = { lang: Locale; name: string; /** The agent's own photo; initials when absent. */ avatarUrl: string | null; items: { key: string; href: string; label: string }[]; banner?: React.ReactNode; children: React.ReactNode };

/** The member portal's own shell (header, sidebar, content, footer) for the agent area and its assisted view. */
export function AgentShell({ lang, name, avatarUrl, items, banner, children }: Props) {
  const dict = getDictionary(lang);
  const d = dict.portal;
  const a = dict.agent;
  return (
    <div className={styles.page}>
      <header className={styles.topbar}>
        <div className={`containerWide ${styles.topbarInner}`}>
          <DrawerToggle label={d.sidebar.open} />
          <Link href={agentPath(lang)} className={styles.brand}>
            <Image src="/tdsp-logo.png" alt="" width={44} height={44} className={styles.logo} priority />
            <span className={styles.brandText}><strong>TDSP</strong><small>{a.title}</small></span>
          </Link>
          <div className={styles.tools}>
            <p className={styles.who}><small>{d.welcome}</small><strong>{name}</strong></p>
            <LanguageSwitcher lang={lang} label={dict.nav.language} variant="compact" />
            <AccountMenu label={d.accountMenu} name={name} role={a.roleText} activeLabel={d.profilePage.accountActive}
              profileHref={agentPath(lang, "profile")} profileLabel={d.nav.profile}
              settingsHref={`/${lang}/${lang === "sw" ? "akaunti" : "account"}`} settingsLabel={dict.nav.myAccount}
              websiteHref={`/${lang}`} websiteLabel={d.backToSite} signOutLabel={dict.accountPage.signOut} avatarUrl={avatarUrl} />
          </div>
        </div>
      </header>
      <div className={styles.frame}>
        <MemberSidebar lang={lang} dict={d} name={name} category={null} roleText={a.roleText} profileHref={agentPath(lang, "profile")} unread={0} logoutLabel={d.sidebar.logout} collapseLabel={d.sidebar.menu} items={items} avatarUrl={avatarUrl}>
          <div className={sb.support}><SupportCard dict={d.dash} placement="sidebar" /></div>
        </MemberSidebar>
        <div className={styles.content}>
          {banner}
          <div className={`containerWide ${styles.shell}`}>
            <main id="main" className={styles.body}>{children}</main>
          </div>
          <PortalFooter lang={lang} />
        </div>
      </div>
      <AgentBottomNav lang={lang} nav={dict.nav} items={items} label={d.bottomNavLabel} more={d.more} tabs={d.tabs} />
    </div>
  );
}
