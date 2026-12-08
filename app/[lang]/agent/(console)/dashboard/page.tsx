import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { UserCheck, UserPlus, UsersRound } from "lucide-react";
import { Alert } from "@/components/forms/Alert";
import { shortDate } from "@/components/member/membership/format";
import { AdminDataTable } from "@/components/staff/DataTable";
import styles from "@/components/staff/Staff.module.css";
import { AdminEmptyState, AdminErrorState, AdminStatCard } from "@/components/staff/ui";
import { agentPath, personPath } from "@/lib/agent/config";
import { requireAgent } from "@/lib/auth/agent";
import { listMyPeople } from "@/lib/data/agent";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).agent.dash.title } : {};
}

export default async function AgentDashboard({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { agent } = await requireAgent(lang);
  const dict = getDictionary(lang);
  const a = dict.agent;
  const d = a.dash;
  const title = <div className={styles.head}><h1>{d.title}</h1><p>{d.text}</p></div>;
  if (agent.status !== "active") return <>{title}<Alert kind="error">{a.state[agent.status as "suspended" | "ended"]}</Alert></>;

  const people = await listMyPeople();
  const full = agent.people >= agent.limit;
  const columns = (["name", "phone", "registered", "reference", "member"] as const).map((key) => ({ key, label: d.cols[key] }));
  const rows = (people ?? []).map((p) => {
    const status = (p.application ?? "none") as keyof typeof a.status;
    return {
      id: p.id,
      href: `${personPath(lang, p.id)}/dashboard`,
      cells: { name: p.name, phone: p.phone ?? "-", registered: shortDate(lang, p.registeredAt), reference: p.memberNumber ?? p.reference ?? "-", member: d.memberStates[(p.memberStatus ?? "none") as keyof typeof d.memberStates] ?? "-" },
      status: { label: a.status[status], tone: status === "approved" ? ("ok" as const) : status === "rejected" ? ("bad" as const) : ("wait" as const) },
      filter: status,
    };
  });

  return (
    <>
      <div className={styles.headRow}>
        {title}
        <div className={styles.actions}>
          {full
            ? <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} disabled><UserPlus size={18} aria-hidden="true" /> {d.register}</button>
            : <Link href={agentPath(lang, "register")} className={`${styles.btn} ${styles.btnPrimary}`}><UserPlus size={18} aria-hidden="true" /> {d.register}</Link>}
        </div>
      </div>
      {full && <Alert kind="error">{d.limit.replace("{max}", String(agent.limit))}</Alert>}
      <div className={styles.stats}>
        <AdminStatCard Icon={UsersRound} label={d.total} value={agent.people} />
        <AdminStatCard Icon={UserCheck} label={d.max} value={agent.limit} />
        <AdminStatCard Icon={UserPlus} label={d.free} value={Math.max(0, agent.limit - agent.people)} />
      </div>
      <h2>{d.people}</h2>
      {people === null ? <AdminErrorState text={d.loadError} retry={d.retry} />
        : rows.length === 0 ? <AdminEmptyState title={d.emptyTitle} text={d.emptyText} />
        : <AdminDataTable columns={columns} rows={rows} labels={dict.staff.panel.table} filters={(Object.keys(a.status) as (keyof typeof a.status)[]).map((k) => ({ value: k, label: a.status[k] }))} />}
    </>
  );
}
