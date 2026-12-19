import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Breadcrumb } from "@/components/Breadcrumb";
import { AgentDetail } from "@/components/staff/agents/AgentDetail";
import type { AgentAudit } from "@/components/staff/membership/AgentManage";
import mv from "@/components/staff/membership/Membership.module.css";
import styles from "@/components/staff/Staff.module.css";
import { listAgents } from "@/lib/data/agent";
import { listAudit } from "@/lib/data/staff";
import { staffPath } from "@/lib/staff/config";
import { staffMetadata, staffPage } from "@/lib/staff/page";

type Props = { params: Promise<{ lang: string; id: string }> };
export const generateMetadata = ({ params }: Props) => staffMetadata(params, "agents");
export const dynamic = "force-dynamic";

/** One agent on its own page: capacity, people (loaded when their tab opens), audit history and management. Every action is checked by the database (agents.manage). */
export default async function StaffAgentDetail({ params }: Props) {
  const { id } = await params;
  const { lang, dict, s } = await staffPage(params, "agents");
  const d = dict.agent.admin;
  const u = d.ui;
  const base = staffPath(lang, "agents");
  const [rows, log] = await Promise.all([listAgents(), listAudit(300)]);
  const agent = rows?.find((r) => r.id === id) ?? null;
  const audit: AgentAudit = log.kind === "allowed" ? { state: "ok", rows: log.rows.filter((e) => e.entity === "agent" && e.entityId === id).slice(0, 20) } : { state: log.kind === "forbidden" ? "forbidden" : "error", rows: [] };

  return (
    <>
      <div className={styles.crumb}><Breadcrumb label={s.panel.crumbLabel} items={[{ label: s.nav.dashboard, href: staffPath(lang, "dashboard") }, { label: s.nav.agents, href: base }, { label: u.detailsTitle }]} /></div>
      {rows === null ? <p className={styles.empty} role="alert">{d.errors.forbidden}</p>
        : !agent ? <div className={mv.empty}><strong>{u.notFound}</strong><Link className={mv.act} href={base}><ArrowLeft size={16} aria-hidden="true" />{u.backAgents}</Link></div>
        : <AgentDetail agent={agent} others={rows.filter((r) => r.id !== agent.id && r.status === "active")} audit={audit} lang={lang} d={d} c={s.panel.confirm} backHref={base} />}
    </>
  );
}
