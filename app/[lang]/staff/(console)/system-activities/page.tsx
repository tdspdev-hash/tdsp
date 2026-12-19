import { Activity, AlertTriangle, Calendar, Database, Eye, Globe, HardDrive, Info, Layers, Lock, ShieldCheck, Users } from "lucide-react";
import { ActivitiesView } from "@/components/staff/activities/ActivitiesView";
import styles from "@/components/staff/activities/Activities.module.css";
import { DashboardStats, type Stat } from "@/components/staff/dashboard/DashboardStatCard";
import { AdminErrorState, AdminPageHeader } from "@/components/staff/ui";
import { PAGE_SIZES, getActivitySummary, listActivityPage, type ActivityQuery } from "@/lib/data/activities";
import { getMonitoringSummary } from "@/lib/data/staff";
import { createClient } from "@/lib/supabase/server";
import { staffMetadata, staffPage } from "@/lib/staff/page";

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
export const generateMetadata = ({ params }: Props) => staffMetadata(params, "audit");
export const dynamic = "force-dynamic";

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/**
 * System Activities (the former Audit Logs). Read only and admins only: the database refuses everyone else, and nobody can change or
 * delete an entry. Search, filters, sorting and paging happen in the database via the URL; the browser only ever holds one page.
 */
export default async function SystemActivities({ params, searchParams }: Props) {
  const { s, p, header, isAdmin } = await staffPage(params, "audit");
  const L = p.activities;
  const o = p.overview;
  if (!isAdmin) return (<><AdminPageHeader {...header} /><p className="empty" role="alert">{L.log.forbidden}</p></>);

  const sp = await searchParams;
  const size = Number(one(sp.size));
  const sort = one(sp.sort);
  const query: ActivityQuery = {
    q: one(sp.q).slice(0, 80), category: one(sp.act), user: one(sp.user), status: one(sp.status), from: one(sp.from), to: one(sp.to),
    page: Math.max(1, Math.floor(Number(one(sp.page))) || 1), size: (PAGE_SIZES as readonly number[]).includes(size) ? size : 10,
    sort: sort === "activity" || sort === "record" ? sort : "date", dir: one(sp.dir) === "asc" ? "asc" : "desc",
  };
  const [summary, page, monitor, storage] = await Promise.all([
    getActivitySummary(),
    listActivityPage(query),
    getMonitoringSummary(),
    createClient().then((c) => c.storage.listBuckets()).then((r) => !r.error).catch(() => null),
  ]);

  const n = (v: number | null | undefined) => (typeof v === "number" ? v.toLocaleString("en-GB") : L.kpi.unavailable);
  const sum = summary.kind === "ok" ? summary.value : null;
  const stats: Stat[] = [
    { key: "total", Icon: Activity, tone: "green", label: L.kpi.total, value: n(sum?.total), note: L.kpi.totalNote },
    { key: "today", Icon: Calendar, tone: "green", label: L.kpi.today, value: n(sum?.today), note: L.kpi.todayNote },
    { key: "users", Icon: Users, tone: "green", label: L.kpi.users, value: n(sum?.usersToday), note: L.kpi.usersNote },
    { key: "security", Icon: ShieldCheck, tone: "green", label: L.kpi.security, value: n(sum?.security), note: L.kpi.securityNote },
    { key: "failed", Icon: AlertTriangle, tone: "gold", label: L.kpi.failed, value: n(sum?.failed), note: L.kpi.failedNote },
  ];

  const env = process.env.VERCEL_ENV;
  const envLabel = env === "production" ? L.status.production : env === "preview" ? L.status.preview : process.env.NODE_ENV === "development" ? L.status.development : L.status.unknown;
  const version = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || null;
  const db = monitor.kind === "ok";
  const items: { Icon: typeof Database; label: string; value: string; tone: "ok" | "bad" | "grey" }[] = [
    { Icon: Database, label: L.status.database, value: db ? L.status.connected : L.status.down, tone: db ? "ok" : "bad" },
    { Icon: HardDrive, label: L.status.storage, value: storage === null ? L.status.unknown : storage ? L.status.connected : L.status.down, tone: storage === null ? "grey" : storage ? "ok" : "bad" },
    { Icon: Globe, label: L.status.environment, value: envLabel, tone: envLabel === L.status.unknown ? "grey" : "ok" },
    { Icon: Info, label: L.status.version, value: version ?? o.unknown, tone: version ? "ok" : "grey" },
  ];

  return (
    <>
      <AdminPageHeader {...header} />
      <ul className={styles.badges} aria-label={L.badges.readOnly}>
        <li className={styles.pill}><Lock size={14} aria-hidden="true" /><span className={styles.pillLong}>{L.badges.admins}</span><span className={styles.pillShort}>{L.badges.adminsShort}</span></li>
        <li className={styles.pill}><Eye size={14} aria-hidden="true" />{L.badges.readOnly}</li>
        <li className={styles.pill}><ShieldCheck size={14} aria-hidden="true" />{L.badges.audited}</li>
      </ul>
      <div className={styles.kpis}><DashboardStats stats={stats} label={L.kpi.total} five /></div>

      <section className={styles.statusCard} aria-labelledby="act-status" style={{ marginTop: "var(--space-3)" }}>
        <h2 id="act-status"><Layers size={18} aria-hidden="true" />{L.status.title}</h2>
        <ul className={styles.stat}>
          {items.map(({ Icon, label, value, tone }) => (
            <li key={label}><span className={styles.sIcon}><Icon size={20} aria-hidden="true" /></span><span className={styles.sText}><strong>{label}</strong><span className={styles.chip} data-tone={tone === "ok" ? undefined : tone}>{value}</span></span></li>
          ))}
        </ul>
      </section>

      {page.kind === "ok" ? <ActivitiesView lang={header.home.href.split("/")[1]} labels={L} query={query} data={page.value} />
        : <AdminErrorState text={page.kind === "forbidden" ? L.log.forbidden : s.loadError} retry={s.retry} />}
    </>
  );
}
