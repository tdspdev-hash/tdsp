import styles from "@/components/staff/Staff.module.css";
import { AdminErrorState, AdminPageHeader, AdminStatCard } from "@/components/staff/ui";
import { getMonitoringSummary } from "@/lib/data/staff";
import { createClient } from "@/lib/supabase/server";
import { staffMetadata, staffPage } from "@/lib/staff/page";
import { Activity, CircleDollarSign, ClipboardCheck, Clock, Database, UserCheck, UserMinus, Users } from "lucide-react";

type Props = { params: Promise<{ lang: string }> };
export const generateMetadata = ({ params }: Props) => staffMetadata(params, "monitoring");
export const dynamic = "force-dynamic";

/** Admins only. Shows what the database and the app can report; anything not recorded anywhere says so instead of guessing. No secrets or values. */
export default async function StaffMonitoring({ params }: Props) {
  const { lang, s, p, header, isAdmin } = await staffPage(params, "monitoring");
  const d = p.monitoring;
  if (!isAdmin) return (<><AdminPageHeader {...header} /><p className={styles.empty} role="alert">{d.adminOnly}</p></>);
  const [summary, storage] = await Promise.all([
    getMonitoringSummary(),
    createClient().then((c) => c.storage.listBuckets()).then((r) => !r.error).catch(() => false),
  ]);
  const when = new Intl.DateTimeFormat(lang === "sw" ? "sw-TZ" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Dar_es_Salaam" });
  const version = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || d.unknown;
  const deployment = process.env.VERCEL_DEPLOYMENT_ID?.slice(0, 16) || d.unknown;
  const env = process.env.VERCEL_ENV || d.unknown;
  const ok = summary.kind === "ok";
  const rows: [string, string][] = [
    [d.app, d.running], [d.environment, env], [d.version, version], [d.deployment, deployment],
    [d.database, ok ? d.connected : d.unavailable], [d.storage, storage ? d.connected : d.unavailable],
    [d.emailFailures, d.notConfigured], [d.authErrors, d.notConfigured], [d.systemErrors, d.notConfigured], [d.uploadErrors, d.notConfigured],
    [d.backups, d.notConfigured], [d.restoreTest, d.notConfigured],
  ];
  return (
    <>
      <AdminPageHeader {...header} />
      <section className={styles.card} aria-label={d.healthTitle}>
        <h2>{d.healthTitle}</h2>
        <dl className={styles.private}>{rows.map(([k, v]) => <div key={k} style={{ display: "contents" }}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      </section>
      {summary.kind !== "ok" ? <AdminErrorState text={summary.kind === "forbidden" ? d.adminOnly : d.summaryUnavailable} retry={s.retry} /> : (
        <>
          <p className={styles.summary}>{d.checkedAt.replace("{time}", when.format(new Date(summary.data.checkedAt)))}</p>
          <div className={styles.grid}>
            <AdminStatCard Icon={UserCheck} label={d.pendingRegistrations} value={summary.data.pendingRegistrations} />
            <AdminStatCard Icon={ClipboardCheck} label={d.joiningReceipts} value={summary.data.joiningReceiptsWaiting} />
            <AdminStatCard Icon={CircleDollarSign} label={d.packagePayments} value={summary.data.packagePaymentsWaiting} />
            <AdminStatCard Icon={Users} label={d.withPackage} value={summary.data.membersWithPackage} />
            <AdminStatCard Icon={Clock} label={d.inGrace} value={summary.data.membersInGrace} />
            <AdminStatCard Icon={UserMinus} label={d.basicAccess} value={summary.data.membersBasicAccess} />
            <AdminStatCard Icon={Database} label={d.rejected7d} value={summary.data.rejectedPayments7d} />
            <AdminStatCard Icon={Activity} label={d.actions7d} value={summary.data.adminActions7d} />
          </div>
          <section className={styles.card} aria-label={d.recent}>
            <h2>{d.recent}</h2>
            {summary.data.recentActions.length === 0 ? <p>{d.noneYet}</p> : (
              <ul>{summary.data.recentActions.map((a, i) => <li key={i}>{when.format(new Date(a.at))}: {a.action} ({a.entity})</li>)}</ul>
            )}
          </section>
        </>
      )}
    </>
  );
}
