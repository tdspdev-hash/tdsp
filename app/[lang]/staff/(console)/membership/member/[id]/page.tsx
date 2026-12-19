import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, Landmark, ShieldCheck, UserRound, Users } from "lucide-react";
import { Breadcrumb } from "@/components/Breadcrumb";
import { shortDate } from "@/components/member/membership/format";
import { DashboardStats, type Stat } from "@/components/staff/dashboard/DashboardStatCard";
import { MemberDetail, type Loaded } from "@/components/staff/membership/MemberDetail";
import mv from "@/components/staff/membership/Membership.module.css";
import styles from "@/components/staff/Staff.module.css";
import { requireStaff } from "@/lib/auth/staff";
import { formatTzs } from "@/lib/funding/format";
import { listAudit, listMembers, listMembershipPayments, type AuditEntry, type StaffPayment } from "@/lib/data/staff";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { staffPath } from "@/lib/staff/config";

type Props = { params: Promise<{ lang: string; id: string }> };
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).staff.membership.ui.mdTitle, robots: { index: false, follow: false } } : {};
}

/**
 * One member: the profile the database lets staff see, their payments and recorded changes, and the two audited change forms.
 * Every read and every change runs in the database, which checks the permission. Fields the database does not return are shown as "not available".
 */
export default async function MemberPage({ params }: Props) {
  const { lang, id } = await params;
  if (!isLocale(lang)) notFound();
  await requireStaff(lang);
  const s = getDictionary(lang).staff;
  const d = s.membership;
  const u = d.ui;
  const base = staffPath(lang, "membership");
  const back = `${base}?tab=members`;
  const [list, pay, log] = await Promise.all([listMembers(), listMembershipPayments(), listAudit(300)]);
  const crumb = (label: string) => <div className={styles.crumb}><Breadcrumb label={s.panel.crumbLabel} items={[{ label: s.nav.dashboard, href: staffPath(lang, "dashboard") }, { label: d.title, href: back }, { label }]} /></div>;

  if (list.kind === "forbidden") return <p className={styles.empty} role="alert">{d.forbidden}</p>;
  if (list.kind === "error") return <p className={styles.empty} role="alert">{u.mdLoadError}</p>;
  const m = list.rows.find((x) => x.membershipId === id);
  if (!m) return <>{crumb(u.mdTitle)}<p className={styles.empty} role="alert">{u.mdNotFound}</p><Link href={back} className={styles.btn}><ArrowLeft size={16} aria-hidden="true" /> {u.mdBack}</Link></>;

  const payments: Loaded<StaffPayment> = pay.kind === "allowed" ? { state: "ok", rows: pay.rows.filter((p) => p.memberNumber === m.memberNumber) } : { state: pay.kind === "forbidden" ? "forbidden" : "error" };
  const audit: Loaded<AuditEntry> = log.kind === "allowed" ? { state: "ok", rows: log.rows.filter((e) => e.entityId === m.membershipId || e.entityId === m.userId).slice(0, 20) } : { state: log.kind === "forbidden" ? "forbidden" : "error" };
  const verified = payments.state === "ok" ? payments.rows.filter((p) => p.status === "verified").reduce((a, p) => a + p.amount, 0) : null;
  const status = d.memberStatus[m.status as keyof typeof d.memberStatus] ?? m.status;
  const category = m.category ? d.categories[m.category as keyof typeof d.categories] ?? m.category : d.notProvided;
  const tone = m.status === "active" ? "ok" : "grey";

  const stats: Stat[] = [
    { key: "status", Icon: ShieldCheck, tone: m.status === "active" ? "green" : "grey", label: u.mdKpiStatus, value: status },
    { key: "category", Icon: Users, tone: "green", label: u.mdKpiCategory, value: category },
    { key: "verified", Icon: Landmark, tone: "gold", label: u.mdKpiVerified, value: verified === null ? "-" : formatTzs(verified) },
    { key: "valid", Icon: CalendarDays, tone: "blue", label: u.mdKpiValid, value: m.validUntil ? shortDate(lang, m.validUntil) : d.notProvided },
  ];

  return (
    <>
      {crumb(m.fullName || u.mdTitle)}
      <section className={mv.profile} aria-label={u.mdTitle}>
        <span className={mv.avatar} aria-hidden="true"><UserRound size={30} /></span>
        <div>
          <h1>{m.fullName || d.notProvided}</h1>
          <div className="sub" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 6, color: "#46564c", fontSize: "0.92rem" }}>
            <span>{u.memberNo} {m.memberNumber}</span>
            <span className={mv.pill} data-tone="grey">{category}</span>
            <span className={mv.pill} data-tone={tone}>{status}</span>
          </div>
        </div>
        <Link href={back} className={styles.btn}><ArrowLeft size={16} aria-hidden="true" /> {u.mdBack}</Link>
      </section>
      <div className={mv.kpis}><DashboardStats stats={stats} label={u.kpiLabel} /></div>
      <MemberDetail member={m} payments={payments} audit={audit} lang={lang} d={d} privateDict={s.panel.private} />
    </>
  );
}
