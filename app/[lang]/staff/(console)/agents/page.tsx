import { Breadcrumb } from "@/components/Breadcrumb";
import { AgentsView } from "@/components/staff/AgentsView";
import type { AgentAudit } from "@/components/staff/membership/AgentManage";
import styles from "@/components/staff/Staff.module.css";
import { listAgents } from "@/lib/data/agent";
import { listAudit } from "@/lib/data/staff";
import { staffPath } from "@/lib/staff/config";
import { staffMetadata, staffPage } from "@/lib/staff/page";

type Props = { params: Promise<{ lang: string }> };
export const generateMetadata = ({ params }: Props) => staffMetadata(params, "agents");
export const dynamic = "force-dynamic";

/** Admin management of agents. The database requires the agents.manage permission for every action; the audit log is read only for administrators. */
export default async function StaffAgents({ params }: Props) {
  const { lang, dict, s } = await staffPage(params, "agents");
  const d = dict.agent.admin;
  const [rows, log] = await Promise.all([listAgents(), listAudit(300)]);

  // Audit entries are grouped per agent here, so the browser only receives the entries of agents it can already see.
  const audit: Record<string, AgentAudit> = {};
  for (const r of rows ?? []) {
    audit[r.id] = log.kind === "allowed" ? { state: "ok", rows: log.rows.filter((e) => e.entity === "agent" && e.entityId === r.id).slice(0, 20) } : { state: log.kind === "forbidden" ? "forbidden" : "error", rows: [] };
  }

  return (
    <>
      <div className={styles.crumb}><Breadcrumb label={s.panel.crumbLabel} items={[{ label: s.nav.dashboard, href: staffPath(lang, "dashboard") }, { label: s.nav.agents }]} /></div>
      {rows === null ? <p className={styles.empty} role="alert">{d.errors.forbidden}</p> : <AgentsView lang={lang} d={d} c={s.panel.confirm} rows={rows} audit={audit} />}
    </>
  );
}
