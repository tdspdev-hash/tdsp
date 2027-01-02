import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Bell } from "lucide-react";
import { notFound } from "next/navigation";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { AccountMenu } from "@/components/member/AccountMenu";
import styles from "@/components/member/Member.module.css";
import { PortalFooter } from "@/components/member/PortalFooter";
import { SupportCard } from "@/components/member/dashboard/SupportCard";
import sb from "@/components/member/layout/MemberSidebar.module.css";
import { StaffSearch } from "@/components/staff/shell/StaffSearch";
import { StaffBottomNav } from "@/components/staff/StaffBottomNav";
import { DrawerToggle } from "@/components/member/layout/DrawerToggle";
import { MemberSidebar } from "@/components/member/layout/MemberSidebar";
import { requireStaff } from "@/lib/auth/staff";
import { getOwnAvatar } from "@/lib/data/avatar";
import { getOwnProfile } from "@/lib/data/profile";
import { canManageDocuments, canViewReports, getMonitoringSummary, getWorkQueue, listFundingProjects, listJobVacancies } from "@/lib/data/staff";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { STAFF_NAV_GROUPS, STAFF_SECTIONS, staffPath } from "@/lib/staff/config";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

type Props = { children: React.ReactNode; params: Promise<{ lang: string }> };

/**
 * The staff and admin area: the member portal's own shell (header, sidebar, content, footer) with its own
 * navigation list. Visitors and ordinary members get a 404 (see requireStaff); the database enforces each permission.
 */
export default async function StaffLayout({ children, params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { user, isAdmin, roles, access } = await requireStaff(lang);
  const dict = getDictionary(lang);
  const d = dict.portal;
  const s = dict.staff;
  const profile = await getOwnProfile(user.id);
  const name = profile?.full_name ?? user.email ?? "";
  const avatarUrl = (await getOwnAvatar(user.id))?.url ?? null;
  const queue = await getWorkQueue();
  // Payment receipts waiting to be checked also ring the bell (they come from the admin summary, not the work queue; the
  // database refuses that summary to everyone but administrators, so for others this adds nothing).
  const monitoring = isAdmin ? await getMonitoringSummary() : null;
  const receipts = monitoring?.kind === "ok" ? monitoring.data.joiningReceiptsWaiting + monitoring.data.packagePaymentsWaiting : 0;
  const waiting = queue.applications + queue.requests + queue.listings + queue.providers + receipts;
  // The staff list and the audit log are admin-only in the database, so others are not shown the links.
  const roleText = roles.map((r) => s.panel.staff.roleNames[r as keyof typeof s.panel.staff.roleNames] ?? r).join(", ") || s.roleLabel;
  // Show a module only to someone who can use it. The database still refuses everything else; this only keeps the menu honest.
  // staff_work_queue includes a queue only for a permission the person holds, so it tells us about service requests, market listings and providers.
  const [funding, reports, documents, jobs] = await Promise.all([listFundingProjects(), canViewReports(), canManageDocuments(), listJobVacancies()]);
  // Staff, agents and the audit log are administrator-only functions in the database (they check the administrator role, not a permission name).
  const allowed: Record<string, boolean> = { membership: access.applications || access.members, farmers: access.overview, requests: queue.has.requests, listings: queue.has.listings, providers: queue.has.providers, funding: funding.kind === "allowed", payments: access.applications || access.members || isAdmin, documents, jobs: jobs.kind !== "forbidden", reports, staff: isAdmin, agents: isAdmin, audit: isAdmin };
  // A group appears only when at least one of its items is allowed (the filter leaves nothing for it otherwise).
  const labels = s.panel.dash.navGroups;
  const items = STAFF_NAV_GROUPS.flatMap((g) => STAFF_SECTIONS.filter((x) => x.group === g && (allowed[x.key] ?? true)).map(({ key, slug }) => ({ key, href: staffPath(lang, slug), label: s.nav[key], group: g === "dashboard" ? undefined : g, groupLabel: g === "dashboard" ? undefined : labels[g] })));

  return (
    <div className={styles.page}>
      <header className={styles.topbar} data-area="staff">
        <div className={`containerWide ${styles.topbarInner}`}>
          <DrawerToggle label={d.sidebar.open} />
          <Link href={staffPath(lang, "dashboard")} className={styles.brand}>
            <Image src="/tdsp-logo.png" alt="" width={44} height={44} className={styles.logo} priority />
            <span className={styles.brandText}><strong>TDSP</strong><small>{s.title}</small></span>
          </Link>
          <StaffSearch items={items.map(({ key, href, label }) => ({ key, href, label }))} label={s.panel.shell.searchLabel} placeholder={s.panel.shell.searchPlaceholder} none={s.panel.shell.noResults} />
          <div className={styles.tools}>
            <p className={styles.who}><small>{d.welcome}</small><strong>{name}</strong></p>
            <LanguageSwitcher lang={lang} label={dict.nav.language} variant="compact" />
            <Link href={staffPath(lang, "dashboard")} className={`${styles.iconButton} ${styles.bell}`} aria-label={`${s.panel.queue}: ${waiting}`}>
              <Bell size={20} aria-hidden="true" />
              {waiting > 0 && <span className={styles.bellDot} aria-hidden="true">{waiting > 99 ? "99+" : waiting}</span>}
            </Link>
            <AccountMenu
              label={d.accountMenu}
              name={name}
              role={roleText}
              activeLabel={d.profilePage.accountActive}
              profileHref={staffPath(lang, "settings")}
              profileLabel={s.panel.settings.account}
              settingsHref={staffPath(lang, "settings")}
              settingsLabel={s.nav.settings}
              websiteHref={`/${lang}`}
              websiteLabel={d.backToSite}
              signOutLabel={dict.accountPage.signOut}
              avatarUrl={avatarUrl}
            />
          </div>
        </div>
      </header>
      <div className={styles.frame}>
        <MemberSidebar lang={lang} dict={d} name={name} category={null} roleText={roleText} profileHref={staffPath(lang, "settings")} unread={0} logoutLabel={d.sidebar.logout} items={items} accountLabel={labels.account} collapseLabel={s.panel.collapse} avatarUrl={avatarUrl}>
          <div className={sb.support}><SupportCard dict={d.dash} placement="sidebar" /></div>
        </MemberSidebar>
        <div className={styles.content}>
          <div className={`containerWide ${styles.shell}`}>
            <main id="main" className={styles.body}>{children}</main>
          </div>
          <PortalFooter lang={lang} />
        </div>
      </div>
      <StaffBottomNav lang={lang} nav={dict.nav} items={items.map(({ key, href, label }) => ({ key, href, label }))} label={s.panel.bottomNav.label} shortProjects={s.panel.bottomNav.projects} more={d.more} logoutLabel={d.sidebar.logout} />
    </div>
  );
}
