import { BarChart3, ClipboardList, HandCoins, Handshake, IdCard, Sprout, Store, Users, UsersRound, Wallet, UserCheck } from "lucide-react";
import { shortDate } from "@/components/member/membership/format";
import { greetingKey } from "@/components/member/dashboard/Welcome";
import { DashboardActivity, type ActivityRow } from "@/components/staff/dashboard/DashboardActivity";
import { DashboardCard } from "@/components/staff/dashboard/DashboardSectionHeader";
import { DashboardEmptyState } from "@/components/staff/dashboard/DashboardEmptyState";
import { DashboardQuickActions, type QuickAction } from "@/components/staff/dashboard/DashboardQuickActions";
import { DashboardStats, type Stat } from "@/components/staff/dashboard/DashboardStatCard";
import { DashboardFunding } from "@/components/staff/dashboard/DashboardFunding";
import { DashboardWelcome } from "@/components/staff/dashboard/DashboardWelcome";
import { DashboardWorkQueue, type QueueItem } from "@/components/staff/dashboard/DashboardWorkQueue";
import styles from "@/components/staff/dashboard/StaffDashboard.module.css";
import { getOwnProfile } from "@/lib/data/profile";
import { formatTzs } from "@/lib/funding/format";
import { getMonitoringSummary, getOverview, getWorkQueue, listApplications, listAudit, listFundingProjects } from "@/lib/data/staff";
import { Donut, DonutLegend } from "@/components/staff/preview/Visuals";
import pv from "@/components/staff/preview/Preview.module.css";
import { staffMetadata, staffPage } from "@/lib/staff/page";
import { staffPath } from "@/lib/staff/config";

type Props = { params: Promise<{ lang: string }> };
export const generateMetadata = ({ params }: Props) => staffMetadata(params, "dashboard");

const counts = (v: unknown): Record<string, number> => (v && typeof v === "object" ? (v as Record<string, number>) : {});
const sum = (v: Record<string, number>) => Object.values(v).reduce((a, b) => a + (Number(b) || 0), 0);
const tone = (status: string): "ok" | "wait" | "bad" | "plain" => (status === "approved" ? "ok" : status === "submitted" || status === "needs_correction" ? "wait" : status === "rejected" ? "bad" : "plain");

/**
 * Overview. Everything shown is read from the database for the signed-in person: the figures, the work queues (the
 * database only returns a queue for a permission the person holds) and the recent records. Nothing is invented; a
 * section with no data or a failed request says so. Quick actions are filtered by what the person can actually use.
 */
export default async function StaffDashboard({ params }: Props) {
  const { lang, dict, s, p, header, access, isAdmin, roles, user } = await staffPage(params, "dashboard");
  const d = p.dash;
  const m = s.membership;
  const [overview, apps, audit, profile, funding, queue, monitoring] = await Promise.all([
    getOverview(), listApplications(null), isAdmin ? listAudit(8) : null, getOwnProfile(user.id), listFundingProjects(), getWorkQueue(), isAdmin ? getMonitoringSummary() : null,
  ]);
  const name = profile?.full_name ?? user.email ?? "";
  const top = roles.includes("super_admin") ? "super_admin" : roles.includes("admin") ? "admin" : "staff";
  const to = (slug: string) => staffPath(lang, slug);
  const date = new Intl.DateTimeFormat(lang === "sw" ? "sw-TZ" : "en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Dar_es_Salaam" }).format(new Date());

  // Key figures: from the overview function. When it fails or is refused, say so instead of showing zeros.
  const v = overview.kind === "allowed" ? overview.value : null;
  const members = counts(v?.members_by_status), applications = counts(v?.applications_by_status);
  // Five figures, all counted by the database. No growth percentages: there is no history to compute them from.
  const stats: Stat[] = v ? [
    { key: "members", Icon: Users, tone: "green", label: d.totalMembers, value: sum(members), href: `${to("membership")}?tab=members` },
    { key: "active", Icon: UserCheck, tone: "green", label: d.activeMembers, value: members.active ?? 0, href: `${to("membership")}?tab=members` },
    { key: "apps", Icon: IdCard, tone: "gold", label: d.pendingApps, value: applications.submitted ?? 0, href: to("membership") },
    { key: "farmers", Icon: Sprout, tone: "green", label: d.farmers, value: Number(v.farmers) || 0, href: to("farmers") },
    { key: "groups", Icon: UsersRound, tone: "blue", label: d.groups, value: Number(v.groups) || 0, href: to("farmers") },
  ] : [];

  // Project funding totals (migration 0027): only people holding a funding permission get rows.
  const fund = funding.kind === "allowed" ? funding.rows : null;
  const asking = fund?.filter((x) => x.target !== null) ?? [];
  const sumOf = (f: (x: (typeof asking)[number]) => number) => asking.reduce((t, x) => t + f(x), 0);
  const collected = fund?.reduce((t, x) => t + x.verified, 0) ?? 0;
  const waiting = fund?.reduce((t, x) => t + x.pending, 0) ?? 0;
  const waitingCount = fund?.reduce((t, x) => t + x.pendingCount, 0) ?? 0;
  const fundedCount = asking.filter((x) => (x.target ?? 0) > 0 && x.verified >= (x.target ?? 0)).length;
  const needed = sumOf((x) => x.target ?? 0);
  const percent = needed > 0 ? Math.min(100, Math.round((collected * 100) / needed)) : null;

  // Work queues: only for permissions the person holds (the database leaves the others out).
  const receipts = monitoring?.kind === "ok" ? monitoring.data.joiningReceiptsWaiting + monitoring.data.packagePaymentsWaiting : null;
  const queueItems: QueueItem[] = [
    ...(queue.has.applications ? [{ key: "apps", Icon: IdCard, label: d.qApplications, count: queue.applications, href: to("membership") }] : []),
    ...(receipts !== null ? [{ key: "receipts", Icon: Wallet, label: d.qReceipts, count: receipts, href: to("payments") }] : []),
    ...(fund ? [{ key: "fund", Icon: HandCoins, label: d.qFunding, count: waitingCount, href: to("funding") }] : []),
    ...(queue.has.requests ? [{ key: "requests", Icon: ClipboardList, label: d.qRequests, count: queue.requests, href: to("requests") }] : []),
    ...(queue.has.listings ? [{ key: "listings", Icon: Store, label: d.qListings, count: queue.listings, href: to("listings") }] : []),
    ...(queue.has.providers ? [{ key: "providers", Icon: Handshake, label: d.qProviders, count: queue.providers, href: to("providers") }] : []),
  ];

  // Quick actions: the same rule, so nothing here leads to a "no permission" page for a person without access.
  const quick: QuickAction[] = [
    ...(access.applications ? [{ key: "review", href: to("membership"), Icon: IdCard, title: d.review, tone: "green" as const }] : []),
    ...(access.members ? [{ key: "members", href: `${to("membership")}?tab=members`, Icon: Users, title: d.members, tone: "green" as const }] : []),
    ...(fund ? [{ key: "funding", href: to("funding"), Icon: HandCoins, title: d.qaFunding, tone: "gold" as const }] : []),
    ...(queue.has.listings ? [{ key: "listings", href: to("listings"), Icon: Store, title: d.qaListings, tone: "green" as const }] : []),
    ...(queue.has.providers ? [{ key: "providers", href: to("providers"), Icon: Handshake, title: d.qaProviders, tone: "gold" as const }] : []),
    ...(isAdmin ? [{ key: "reports", href: to("reports"), Icon: BarChart3, title: d.reports, tone: "blue" as const }] : []),
  ];

  const memberTotal = sum(members);
  const slices = [{ key: "active", value: members.active ?? 0, color: "#159447" }, { key: "suspended", value: members.suspended ?? 0, color: "#f4c000" }, { key: "ended", value: members.ended ?? 0, color: "#3b8ae6" }];
  const legend = slices.map((x) => ({ ...x, label: m.memberStatus[x.key as keyof typeof m.memberStatus], pct: memberTotal ? Math.round((x.value / memberTotal) * 100) : 0 }));

  const appRows: ActivityRow[] = apps.kind === "allowed" ? apps.rows.slice(0, 5).map((a) => ({ id: a.id, primary: a.fullName, secondary: shortDate(lang, a.createdAt), badge: { label: m.appStatus[a.status as keyof typeof m.appStatus] ?? a.status, tone: tone(a.status) } })) : [];
  const clock = (iso: string) => new Intl.DateTimeFormat(lang === "sw" ? "sw-TZ" : "en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Africa/Dar_es_Salaam" }).format(new Date(iso));
  const auditRows: ActivityRow[] = audit?.kind === "allowed" ? audit.rows.slice(0, 5).map((e) => ({ id: String(e.id), primary: e.action.replace(/[._]/g, " "), secondary: [e.actor ? d.by.replace("{name}", e.actor) : null, e.createdAt ? `${shortDate(lang, e.createdAt)} · ${clock(e.createdAt)}` : null].filter(Boolean).join(" · ") })) : [];

  return (
    <div className={styles.dash}>
      <DashboardWelcome greeting={dict.portal.dash.greeting[greetingKey()].replace("{name}", name)} sub={d.welcomeSub} date={date} role={p.staff.roleNames[top]} />

      <section aria-labelledby="sd-figures">
        <h2 id="sd-figures" className={styles.srOnly}>{d.keyFigures}</h2>
        {overview.kind === "error" ? <DashboardEmptyState tone="error" text={d.sectionError} />
          : !v ? <DashboardEmptyState alert text={s.noAccess} />
          : <DashboardStats stats={stats} label={d.keyFigures} five />}
      </section>

      <div className={`${styles.pair} ${styles.even}`}>
        <DashboardCard id="sd-membership" title={d.membershipStatus} href={`${to("membership")}?tab=members`} linkLabel={d.viewAll}>
          {v ? <div className={pv.donutBox}><Donut slices={slices} total={memberTotal} label={d.membersWord} /><DonutLegend items={legend} /></div> : <DashboardEmptyState text={d.sectionError} />}
        </DashboardCard>
        <DashboardWorkQueue title={d.queueTitle} note={d.queueNote} items={queueItems} clearText={d.queueClear} noneText={d.queueNone} />
      </div>

      <div className={`${styles.pair} ${styles.even}`}>
        {fund && (asking.length > 0 || collected > 0 || waiting > 0) ? (
          <DashboardFunding id="sd-funding" title={d.fundTitle} href={to("funding")} linkLabel={d.fundView} collected={formatTzs(collected)} collectedLabel={d.fundCollected}
            neededNote={d.fundCollectedNote.replace("{n}", needed.toLocaleString("en-US"))} percent={percent}
            waiting={{ value: formatTzs(waiting), label: d.fundPending }} remaining={{ value: formatTzs(sumOf((x) => x.remaining ?? 0)), label: d.fundRemaining }}
            projects={{ value: asking.length, label: d.fundProjectsNote.replace("{funded}", String(fundedCount)).replace("{open}", String(asking.length - fundedCount)) }} />
        ) : fund ? <DashboardCard id="sd-funding" title={d.fundTitle} href={to("funding")} linkLabel={d.fundView}><DashboardEmptyState text={d.fundNone} /></DashboardCard> : null}
        <DashboardQuickActions title={d.quick} actions={quick} emptyText={d.quickNone} tiles />
      </div>

      <div className={`${styles.pair} ${styles.even}`}>
        <DashboardActivity id="sd-apps" title={d.recentApps} note={d.recentAppsNote} href={to("membership")} linkLabel={d.viewAll}
          state={!access.applications ? "hidden" : apps.kind === "error" ? "error" : appRows.length === 0 ? "empty" : "ok"} rows={appRows}
          emptyText={d.noApps} errorText={d.sectionError} hiddenText={p.forbidden} />
        <DashboardActivity id="sd-activity" title={d.activity} note={d.activityNote} href={to("system-activities")} linkLabel={d.viewAll}
          state={!isAdmin ? "hidden" : audit?.kind === "error" ? "error" : auditRows.length === 0 ? "empty" : "ok"} rows={auditRows}
          emptyText={d.noActivity} errorText={d.sectionError} hiddenText={d.adminOnly} />
      </div>
    </div>
  );
}
