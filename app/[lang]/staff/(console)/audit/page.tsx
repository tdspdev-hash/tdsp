import { Activity, CircleDollarSign, ClipboardCheck, Clock, ShieldAlert, UserCheck, UserMinus, Users } from "lucide-react";
import { AdminDataTable } from "@/components/staff/DataTable";
import { Panel } from "@/components/staff/DashboardBlocks";
import styles from "@/components/staff/Staff.module.css";
import { AdminEmptyState, AdminErrorState, AdminPageHeader, AdminStatCard } from "@/components/staff/ui";
import { getMonitoringSummary, listAudit } from "@/lib/data/staff";
import { createClient } from "@/lib/supabase/server";
import { staffPath } from "@/lib/staff/config";
import { staffMetadata, staffPage } from "@/lib/staff/page";

type Props = { params: Promise<{ lang: string }> };
export const generateMetadata = ({ params }: Props) => staffMetadata(params, "audit");
export const dynamic = "force-dynamic";

/** Actions that remove, refuse or take back something read as "attention" (red); approvals and publishing as "ok" (green). */
const tone = (action: string): "ok" | "bad" | "wait" =>
  /(reject|revers|delet|revoke|remov|suspend|unpublish|cancel)/.test(action) ? "bad" : /(approv|verif|publish|grant|created|add|record|set|confirm)/.test(action) ? "ok" : "wait";

/**
 * Audit: the whole story in one place. What is waiting for staff right now (counts from the database), a short system status,
 * and the activity log. Read only; admins only (the database refuses everyone else). Entries can never be changed or deleted.
 */
export default async function StaffAudit({ params }: Props) {
  const { lang, s, p, header, isAdmin } = await staffPage(params, "audit");
  const d = p.audit;
  const o = p.overview;
  if (!isAdmin) return (<><AdminPageHeader {...header} /><p className={styles.empty} role="alert">{d.adminOnly}</p></>);
  const [list, summary, storage] = await Promise.all([
    listAudit(200),
    getMonitoringSummary(),
    createClient().then((c) => c.storage.listBuckets()).then((r) => !r.error).catch(() => false),
  ]);
  const locale = lang === "sw" ? "sw-TZ" : "en-GB";
  const when = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Dar_es_Salaam" });
  const to = (slug: string) => staffPath(lang, slug);
  const version = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || o.unknown;
  const env = process.env.VERCEL_ENV || o.unknown;
  const ok = summary.kind === "ok";
  const status: [string, string, boolean][] = [
    [o.database, ok ? o.connected : o.unavailableState, ok],
    [o.storage, storage ? o.connected : o.unavailableState, storage],
    [o.environment, env, true],
    [o.version, version, true],
  ];
  return (
    <>
      <AdminPageHeader {...header} />

      <Panel id="au-now" title={o.nowTitle}>
        {summary.kind !== "ok" ? <p className={styles.muted} role="alert">{summary.kind === "forbidden" ? d.adminOnly : o.unavailable}</p> : (
          <>
            <p className={styles.summary}>{o.checkedAt.replace("{time}", when.format(new Date(summary.data.checkedAt)))}</p>
            <div className={`${styles.stats} ${styles.statsTight} ${styles.statsFour}`}>
              <AdminStatCard Icon={UserCheck} label={o.pendingRegistrations} value={summary.data.pendingRegistrations} href={to("membership")} />
              <AdminStatCard Icon={ClipboardCheck} label={o.joiningReceipts} value={summary.data.joiningReceiptsWaiting} href={to("payments")} />
              <AdminStatCard Icon={CircleDollarSign} label={o.packagePayments} value={summary.data.packagePaymentsWaiting} href={to("payments")} />
              <AdminStatCard Icon={ShieldAlert} label={o.rejected7d} value={summary.data.rejectedPayments7d} href={to("payments")} />
              <AdminStatCard Icon={Users} label={o.withPackage} value={summary.data.membersWithPackage} href={`${to("membership")}?tab=members`} />
              <AdminStatCard Icon={Clock} label={o.inGrace} value={summary.data.membersInGrace} href={`${to("membership")}?tab=members`} />
              <AdminStatCard Icon={UserMinus} label={o.basicAccess} value={summary.data.membersBasicAccess} href={`${to("membership")}?tab=members`} />
              <AdminStatCard Icon={Activity} label={o.actions7d} value={summary.data.adminActions7d} />
            </div>
          </>
        )}
      </Panel>

      <section className={styles.card} aria-label={o.systemTitle}>
        <h2>{o.systemTitle}</h2>
        <dl className={styles.private}>
          {status.map(([k, v, good]) => (
            <div key={k} style={{ display: "contents" }}><dt>{k}</dt><dd data-tone={good ? "ok" : "bad"}>{v}</dd></div>
          ))}
        </dl>
      </section>

      <section className={styles.section} aria-labelledby="au-log">
        <h2 id="au-log">{o.activityTitle}</h2>
        <p className={styles.summary}>{o.activityNote} {d.latest}</p>
        {list.kind !== "allowed" ? <AdminErrorState text={s.loadError} retry={s.retry} />
          : list.rows.length === 0 ? <AdminEmptyState title={d.empty} />
          : (
            <AdminDataTable
              columns={(["date", "actor", "record", "details"] as const).map((key) => ({ key, label: d.cols[key] }))}
              rows={list.rows.map((e) => ({
                id: e.id,
                filter: e.entity,
                status: { label: e.action, tone: tone(e.action) },
                cells: { date: e.createdAt ? when.format(new Date(e.createdAt)) : "-", actor: e.actor ?? d.system, record: e.entityId ? `${e.entity} ${e.entityId.slice(0, 8)}` : e.entity, details: e.details || "-", action: e.action },
              }))}
              filters={[...new Set(list.rows.map((e) => e.entity))].map((v) => ({ value: v, label: v }))}
              labels={p.table}
              pageSize={20}
            />
          )}
      </section>
    </>
  );
}
