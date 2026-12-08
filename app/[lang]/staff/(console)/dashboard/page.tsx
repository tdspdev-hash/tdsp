import Link from "next/link";
import { Banknote, BarChart3, CheckCircle2, ClipboardList, IdCard, Sprout, UserCheck, UserX, Users, Wallet } from "lucide-react";
import { shortDate } from "@/components/member/membership/format";
import styles from "@/components/staff/Staff.module.css";
import { AdminErrorState, AdminPageHeader, AdminStatCard } from "@/components/staff/ui";
import { getOverview, listApplications, listAudit } from "@/lib/data/staff";
import { staffMetadata, staffPage } from "@/lib/staff/page";
import { staffPath } from "@/lib/staff/config";

type Props = { params: Promise<{ lang: string }> };
export const generateMetadata = ({ params }: Props) => staffMetadata(params, "dashboard");

const counts = (v: unknown): Record<string, number> => (v && typeof v === "object" ? (v as Record<string, number>) : {});
const sum = (v: Record<string, number>) => Object.values(v).reduce((a, b) => a + (Number(b) || 0), 0);

/** Overview: every number is read from the database. Payment cards say "not set up": there is no payment data. */
export default async function StaffDashboard({ params }: Props) {
  const { lang, s, p, header, access, isAdmin } = await staffPage(params, "dashboard");
  const d = p.dash;
  const m = s.membership;
  const [overview, apps, audit] = await Promise.all([getOverview(), listApplications(null), isAdmin ? listAudit(8) : null]);
  const head = <AdminPageHeader {...header} />;
  if (overview.kind === "error") return <>{head}<AdminErrorState text={s.loadError} retry={s.retry} /></>;

  const v = overview.kind === "allowed" ? overview.value : null;
  const members = counts(v?.members_by_status), applications = counts(v?.applications_by_status), requests = counts(v?.requests_by_status);
  const open = (requests.submitted ?? 0) + (requests.in_review ?? 0) + (requests.in_progress ?? 0);
  const to = (slug: string) => staffPath(lang, slug);

  return (
    <>
      {head}
      {!v && <p className={styles.empty} role="alert">{s.noAccess}</p>}
      {v && (
        <div className={styles.stats}>
          <AdminStatCard Icon={Users} label={d.totalMembers} value={sum(members)} href={`${to("membership")}?tab=members`} />
          <AdminStatCard Icon={UserCheck} label={d.activeMembers} value={members.active ?? 0} />
          <AdminStatCard Icon={IdCard} label={d.pendingApps} value={applications.submitted ?? 0} href={to("membership")} />
          <AdminStatCard Icon={UserX} label={d.rejectedApps} value={applications.rejected ?? 0} />
          <AdminStatCard Icon={Sprout} label={d.farmers} value={Number(v.farmers) || 0} href={to("farmers")} />
          <AdminStatCard Icon={Users} label={d.groups} value={Number(v.groups) || 0} href={to("farmers")} />
          <AdminStatCard Icon={ClipboardList} label={d.pendingRequests} value={open} href={to("requests")} />
          <AdminStatCard Icon={Wallet} label={d.pendingPayments} value="-" note={d.notSetUp} href={to("payments")} />
          <AdminStatCard Icon={CheckCircle2} label={d.confirmedPayments} value="-" note={d.notSetUp} href={to("payments")} />
        </div>
      )}
      <section className={styles.section}>
        <h2>{d.quick}</h2>
        <div className={styles.actions}>
          <Link href={to("membership")}><IdCard size={18} aria-hidden="true" />{d.review}</Link>
          <Link href={`${to("membership")}?tab=members`}><Users size={18} aria-hidden="true" />{d.members}</Link>
          <Link href={to("payments")}><Banknote size={18} aria-hidden="true" />{d.payments}</Link>
          <Link href={to("farmers")}><Sprout size={18} aria-hidden="true" />{d.farmersLink}</Link>
          <Link href={to("reports")}><BarChart3 size={18} aria-hidden="true" />{d.reports}</Link>
        </div>
      </section>
      <div className={styles.grid}>
        <section className={styles.card} aria-label={d.recentApps}>
          <h2>{d.recentApps}</h2>
          {!access.applications ? <p className={styles.muted}>{p.forbidden}</p> : apps.kind !== "allowed" || apps.rows.length === 0 ? <p className={styles.muted}>{d.noApps}</p> : (
            <ul className={styles.rows}>{apps.rows.slice(0, 5).map((a) => <li key={a.id}><span>{a.fullName} <small className={styles.muted}>{shortDate(lang, a.createdAt)}</small></span><strong>{m.appStatus[a.status as keyof typeof m.appStatus] ?? a.status}</strong></li>)}</ul>
          )}
        </section>
        <section className={styles.card} aria-label={d.activity}>
          <h2>{d.activity}</h2>
          {!isAdmin ? <p className={styles.muted}>{d.adminOnly}</p> : audit?.kind !== "allowed" || audit.rows.length === 0 ? <p className={styles.muted}>{d.noActivity}</p> : (
            <ul className={styles.rows}>{audit.rows.map((e) => <li key={e.id}><span>{e.action}</span><small className={styles.muted}>{shortDate(lang, e.createdAt)}</small></li>)}</ul>
          )}
        </section>
      </div>
    </>
  );
}
