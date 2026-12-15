import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumb } from "@/components/Breadcrumb";
import { notFound } from "next/navigation";
import { PageBanner } from "@/components/staff/DashboardBlocks";
import { MembershipView } from "@/components/staff/MembershipView";
import styles from "@/components/staff/Staff.module.css";
import { requireStaff } from "@/lib/auth/staff";
import { listApplications, listMembers } from "@/lib/data/staff";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { staffPath } from "@/lib/staff/config";

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ tab?: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).staff.nav.membership } : {};
}

/** Applications to review and members to manage. Every action runs in the database, which checks the permission. */
export default async function StaffMembership({ params, searchParams }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  await requireStaff(lang);
  const { tab: raw } = await searchParams;
  const tab = raw === "members" ? "members" : "applications";
  const s = getDictionary(lang).staff;
  const d = s.membership;
  const [apps, mems] = await Promise.all([listApplications(null), listMembers()]);
  const base = staffPath(lang, "membership");

  return (
    <>
      <div className={styles.crumb}><Breadcrumb label={s.panel.crumbLabel} items={[{ label: s.nav.dashboard, href: staffPath(lang, "dashboard") }, { label: d.title }]} /></div>
      <PageBanner title={d.title} text={d.intro} />
      <nav className={styles.tabs} aria-label={d.tabsLabel}>
        <Link href={base} aria-current={tab === "applications" ? "page" : undefined}>{d.tabs.applications}</Link>
        <Link href={`${base}?tab=members`} aria-current={tab === "members" ? "page" : undefined}>{d.tabs.members}</Link>
      </nav>
      {(tab === "applications" ? apps : mems).kind === "error" ? (
        <p className={styles.empty} role="alert">{s.loadError}</p>
      ) : (
        <MembershipView lang={lang} dict={d} privateDict={s.panel.private} tab={tab} applications={apps.kind === "allowed" ? apps.rows : null} members={mems.kind === "allowed" ? mems.rows : null} />
      )}
    </>
  );
}
