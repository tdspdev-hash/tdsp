import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { UserCheck, UserPlus, UsersRound } from "lucide-react";
import { Welcome } from "@/components/member/dashboard/Welcome";
import { ActionTiles, DashClosing, DashFrame, Panel, SummaryBar } from "@/components/staff/DashboardBlocks";
import { Alert } from "@/components/forms/Alert";
import { shortDate } from "@/components/member/membership/format";
import { AdminDataTable } from "@/components/staff/DataTable";
import styles from "@/components/staff/Staff.module.css";
import { AdminEmptyState, AdminErrorState } from "@/components/staff/ui";
import { getOwnProfile } from "@/lib/data/profile";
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
  const { agent, user } = await requireAgent(lang);
  const dict = getDictionary(lang);
  const a = dict.agent;
  const d = a.dash;
  const name = (await getOwnProfile(user.id))?.full_name ?? user.email ?? "";
  const welcome = <Welcome lang={lang} name={name} dict={dict.portal.dash} sub={d.text} pill={a.roleText} />;
  if (agent.status !== "active") return <DashFrame title={d.title}>{welcome}<Alert kind="error">{a.state[agent.status as "suspended" | "ended"]}</Alert></DashFrame>;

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
    <DashFrame title={d.title}>
      {welcome}
      <SummaryBar Icon={UsersRound} title={a.roleText} label={a.title} ariaLabel={a.title} facts={[
        { Icon: UsersRound, value: agent.people, label: d.total },
        { Icon: UserCheck, value: agent.limit, label: d.max },
        { Icon: UserPlus, value: Math.max(0, agent.limit - agent.people), label: d.free },
      ]} />
      {full && <Alert kind="error">{d.limit.replace("{max}", String(agent.limit))}</Alert>}
      {full
        ? <div className={styles.actions}><button type="button" className={`${styles.btn} ${styles.btnPrimary}`} disabled><UserPlus size={18} aria-hidden="true" /> {d.register}</button></div>
        : <ActionTiles tiles={[{ href: agentPath(lang, "register"), Icon: UserPlus, title: d.register }]} />}
      <Panel id="ad-people" title={d.people}>
        {people === null ? <AdminErrorState text={d.loadError} retry={d.retry} />
          : rows.length === 0 ? <AdminEmptyState title={d.emptyTitle} text={d.emptyText} />
          : <AdminDataTable columns={columns} rows={rows} labels={dict.staff.panel.table} filters={(Object.keys(a.status) as (keyof typeof a.status)[]).map((k) => ({ value: k, label: a.status[k] }))} />}
      </Panel>
      <DashClosing lang={lang} dict={dict.portal.dash} />
    </DashFrame>
  );
}
