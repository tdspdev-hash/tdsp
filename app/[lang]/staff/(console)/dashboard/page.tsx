import { Banknote, BarChart3, CheckCircle2, ClipboardList, HandCoins, Hourglass, IdCard, ShieldCheck, Sprout, Target, UserCheck, UserX, Users, Wallet } from "lucide-react";
import { shortDate } from "@/components/member/membership/format";
import { Welcome } from "@/components/member/dashboard/Welcome";
import { ActionTiles, DashFrame, Panel, PanelPair, SummaryBar } from "@/components/staff/DashboardBlocks";
import styles from "@/components/staff/Staff.module.css";
import { AdminErrorState, AdminStatCard } from "@/components/staff/ui";
import { getOwnProfile } from "@/lib/data/profile";
import { formatTzs } from "@/lib/funding/format";
import { getOverview, listApplications, listAudit, listFundingProjects } from "@/lib/data/staff";
import { staffMetadata, staffPage } from "@/lib/staff/page";
import { staffPath } from "@/lib/staff/config";

type Props = { params: Promise<{ lang: string }> };
export const generateMetadata = ({ params }: Props) => staffMetadata(params, "dashboard");

const counts = (v: unknown): Record<string, number> => (v && typeof v === "object" ? (v as Record<string, number>) : {});
const sum = (v: Record<string, number>) => Object.values(v).reduce((a, b) => a + (Number(b) || 0), 0);

/**
 * Overview, in the member dashboard's design (greeting, green summary bar, action tiles, panels). Every number is read
 * from the database. Payment cards say "not set up": there is no payment data.
 */
export default async function StaffDashboard({ params }: Props) {
  const { lang, dict, s, p, header, access, isAdmin, roles, user } = await staffPage(params, "dashboard");
  const d = p.dash;
  const m = s.membership;
  const [overview, apps, audit, profile, funding] = await Promise.all([getOverview(), listApplications(null), isAdmin ? listAudit(8) : null, getOwnProfile(user.id), listFundingProjects()]);
  const name = profile?.full_name ?? user.email ?? "";
  const top = roles.includes("super_admin") ? "super_admin" : roles.includes("admin") ? "admin" : "staff";
  const roleName = p.staff.roleNames[top];
  const welcome = <Welcome lang={lang} name={name} dict={dict.portal.dash} sub={header.text} pill={roleName} />;
  if (overview.kind === "error") return <DashFrame title={header.title}>{welcome}<AdminErrorState text={s.loadError} retry={s.retry} /></DashFrame>;

  const v = overview.kind === "allowed" ? overview.value : null;
  const members = counts(v?.members_by_status), applications = counts(v?.applications_by_status), requests = counts(v?.requests_by_status);
  const open = (requests.submitted ?? 0) + (requests.in_review ?? 0) + (requests.in_progress ?? 0);
  const to = (slug: string) => staffPath(lang, slug);
  const facts = v
    ? [
        { Icon: Users, value: sum(members), label: d.totalMembers },
        { Icon: UserCheck, value: members.active ?? 0, label: d.activeMembers },
        { Icon: IdCard, value: applications.submitted ?? 0, label: d.pendingApps },
      ]
    : [];

  // Project funding totals (migration 0027). Only people with a funding permission get rows; for everyone else the block is simply absent.
  const fund = funding.kind === "allowed" ? funding.rows : null;
  const asking = fund?.filter((x) => x.target !== null) ?? [];
  const sumOf = (f: (x: (typeof asking)[number]) => number) => asking.reduce((t, x) => t + f(x), 0);
  const targetTotal = sumOf((x) => x.target ?? 0);
  const collected = fund?.reduce((t, x) => t + x.verified, 0) ?? 0;
  const waiting = fund?.reduce((t, x) => t + x.pending, 0) ?? 0;
  const waitingCount = fund?.reduce((t, x) => t + x.pendingCount, 0) ?? 0;
  const fundedCount = asking.filter((x) => (x.target ?? 0) > 0 && x.verified >= (x.target ?? 0)).length;
  const fundBlock = fund && (
    <Panel id="sd-funding" title={d.fundTitle} href={to("funding")} linkLabel={d.fundView}>
      {asking.length === 0 && collected === 0 && waiting === 0 ? <p className={styles.muted}>{d.fundNone}</p> : (
        <div className={`${styles.stats} ${styles.statsTight} ${styles.statsFour}`}>
          <AdminStatCard Icon={HandCoins} label={d.fundCollected} value={formatTzs(collected)} note={d.fundCollectedNote.replace("{n}", targetTotal.toLocaleString("en-US"))} href={to("funding")} />
          <AdminStatCard Icon={Hourglass} label={d.fundPending} value={formatTzs(waiting)} note={d.fundPendingNote.replace("{n}", String(waitingCount))} href={to("funding")} />
          <AdminStatCard Icon={Target} label={d.fundRemaining} value={formatTzs(sumOf((x) => x.remaining ?? 0))} href={to("funding")} />
          <AdminStatCard Icon={Sprout} label={d.fundProjects} value={asking.length} note={d.fundProjectsNote.replace("{funded}", String(fundedCount)).replace("{open}", String(asking.length - fundedCount))} href={to("funding")} />
        </div>
      )}
    </Panel>
  );

  return (
    <DashFrame title={header.title}>
      {welcome}
      <SummaryBar Icon={ShieldCheck} title={roleName} label={d.role} ariaLabel={d.role} facts={facts} />
      {!v && <p className={styles.empty} role="alert">{s.noAccess}</p>}
      {v && (
        <div className={`${styles.stats} ${styles.statsTight}`}>
          <AdminStatCard Icon={UserX} label={d.rejectedApps} value={applications.rejected ?? 0} />
          <AdminStatCard Icon={Sprout} label={d.farmers} value={Number(v.farmers) || 0} href={to("farmers")} />
          <AdminStatCard Icon={Users} label={d.groups} value={Number(v.groups) || 0} href={to("farmers")} />
          <AdminStatCard Icon={ClipboardList} label={d.pendingRequests} value={open} href={to("requests")} />
          <AdminStatCard Icon={Wallet} label={d.pendingPayments} value="-" note={d.notSetUp} href={to("payments")} />
          <AdminStatCard Icon={CheckCircle2} label={d.confirmedPayments} value="-" note={d.notSetUp} href={to("payments")} />
        </div>
      )}
      {fundBlock}
      <ActionTiles five tiles={[
        { href: to("membership"), Icon: IdCard, title: d.review },
        { href: `${to("membership")}?tab=members`, Icon: Users, title: d.members },
        { href: to("payments"), Icon: Banknote, title: d.payments },
        { href: to("farmers"), Icon: Sprout, title: d.farmersLink },
        { href: to("reports"), Icon: BarChart3, title: d.reports },
      ]} />
      <PanelPair>
        <Panel id="sd-apps" title={d.recentApps} href={to("membership")} linkLabel={d.viewAll}>
          {!access.applications ? <p className={styles.muted}>{p.forbidden}</p> : apps.kind !== "allowed" || apps.rows.length === 0 ? <p className={styles.muted}>{d.noApps}</p> : (
            <ul className={styles.rows}>{apps.rows.slice(0, 5).map((a) => <li key={a.id}><span>{a.fullName} <small className={styles.muted}>{shortDate(lang, a.createdAt)}</small></span><strong>{m.appStatus[a.status as keyof typeof m.appStatus] ?? a.status}</strong></li>)}</ul>
          )}
        </Panel>
        <Panel id="sd-activity" title={d.activity} href={isAdmin ? to("audit") : undefined} linkLabel={d.viewAll}>
          {!isAdmin ? <p className={styles.muted}>{d.adminOnly}</p> : audit?.kind !== "allowed" || audit.rows.length === 0 ? <p className={styles.muted}>{d.noActivity}</p> : (
            <ul className={styles.rows}>{audit.rows.map((e) => <li key={e.id}><span>{e.action}</span><small className={styles.muted}>{shortDate(lang, e.createdAt)}</small></li>)}</ul>
          )}
        </Panel>
      </PanelPair>
    </DashFrame>
  );
}
