import type { Metadata } from "next";
import Link from "next/link";
import { Info, Leaf, UserCheck, UserMinus, Users, IdCard } from "lucide-react";
import { Breadcrumb } from "@/components/Breadcrumb";
import { notFound } from "next/navigation";
import { DashboardStats, type Stat } from "@/components/staff/dashboard/DashboardStatCard";
import { MembershipView } from "@/components/staff/MembershipView";
import styles from "@/components/staff/Staff.module.css";
import mv from "@/components/staff/membership/Membership.module.css";
import { requireStaff } from "@/lib/auth/staff";
import { getOverview, listApplications, listMembers } from "@/lib/data/staff";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { staffPath } from "@/lib/staff/config";

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ tab?: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).staff.nav.membership } : {};
}

const counts = (v: unknown): Record<string, number> => {
  const out: Record<string, number> = {};
  if (v && typeof v === "object" && !Array.isArray(v)) for (const [k, n] of Object.entries(v)) out[k] = Number(n) || 0;
  return out;
};
const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);

/** Applications to review and members to manage. Every action runs in the database, which checks the permission. */
export default async function StaffMembership({ params, searchParams }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { isAdmin } = await requireStaff(lang);
  const { tab: raw } = await searchParams;
  const tab = raw === "members" ? "members" : "applications";
  const dict = getDictionary(lang);
  const s = dict.staff;
  const d = s.membership;
  const u = d.ui;
  const [apps, mems, overview] = await Promise.all([listApplications(null), listMembers(), getOverview()]);
  const base = staffPath(lang, "membership");

  // Figures counted by the database (admin_overview), whatever the filters or page; the lists are the fallback. No growth percentages: there is no history to compute them from.
  const v = overview.kind === "allowed" ? overview.value : null;
  const mem = counts(v?.members_by_status), app = counts(v?.applications_by_status);
  const memTotal = v ? sum(mem) : mems.kind === "allowed" ? mems.rows.length : null;
  const appTotal = v ? sum(app) : apps.kind === "allowed" ? apps.rows.length : null;
  const active = v ? mem.active ?? 0 : mems.kind === "allowed" ? mems.rows.filter((m) => m.status === "active").length : null;
  const pending = v ? app.submitted ?? 0 : apps.kind === "allowed" ? apps.rows.filter((a) => a.status === "submitted").length : null;
  const inactive = memTotal !== null && active !== null ? memTotal - active : null;
  const stats: Stat[] = [
    { key: "total", Icon: Users, tone: "green", label: u.kpiTotal, value: memTotal ?? "-" },
    { key: "active", Icon: UserCheck, tone: "green", label: u.kpiActive, value: active ?? "-" },
    { key: "pending", Icon: IdCard, tone: "gold", label: u.kpiPending, value: pending ?? "-" },
    { key: "inactive", Icon: UserMinus, tone: "grey", label: u.kpiInactive, value: inactive ?? "-" },
  ];
  const count = (n: number | null) => (n === null ? "" : ` (${n})`);

  return (
    <>
      <div className={styles.crumb}><Breadcrumb label={s.panel.crumbLabel} items={[{ label: s.nav.dashboard, href: staffPath(lang, "dashboard") }, { label: d.title }]} /></div>
      <header className={mv.head}><h1>{d.title}</h1><p>{u.subtitle}</p></header>
      <div className={mv.rule} role="note"><Info size={20} aria-hidden="true" /><p>{u.rule}</p><Leaf className={mv.leaf} size={64} strokeWidth={1} aria-hidden="true" /></div>
      <div className={mv.kpis}><DashboardStats stats={stats} label={u.kpiLabel} /></div>
      <nav className={mv.pills} aria-label={d.tabsLabel}>
        <Link href={base} aria-current={tab === "applications" ? "page" : undefined}>{d.tabs.applications}{count(appTotal)}</Link>
        <Link href={`${base}?tab=members`} aria-current={tab === "members" ? "page" : undefined}>{d.tabs.members}{count(memTotal)}</Link>
      </nav>
      {(tab === "applications" ? apps : mems).kind === "error" ? (
        <p className={styles.empty} role="alert">{s.loadError}</p>
      ) : (
        <MembershipView key={tab} lang={lang} dict={d} privateDict={s.panel.private} tab={tab} applications={apps.kind === "allowed" ? apps.rows : null} members={mems.kind === "allowed" ? mems.rows : null} admin={isAdmin ? { join: dict.join, form: dict.form, agent: dict.agent } : undefined} />
      )}
    </>
  );
}
