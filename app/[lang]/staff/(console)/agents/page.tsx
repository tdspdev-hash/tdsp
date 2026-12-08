import { AgentsAdmin } from "@/components/staff/AgentsAdmin";
import styles from "@/components/staff/Staff.module.css";
import { AdminPageHeader } from "@/components/staff/ui";
import { listAgents } from "@/lib/data/agent";
import { staffMetadata, staffPage } from "@/lib/staff/page";

type Props = { params: Promise<{ lang: string }> };
export const generateMetadata = ({ params }: Props) => staffMetadata(params, "agents");

/** Admin management of agents. The database requires the agents.manage permission for every action. */
export default async function StaffAgents({ params }: Props) {
  const { lang, dict, p, header } = await staffPage(params, "agents");
  const rows = await listAgents();
  const d = dict.agent.admin;
  return (
    <>
      <AdminPageHeader {...header} />
      {rows === null ? <p className={styles.empty} role="alert">{d.errors.forbidden}</p> : <AgentsAdmin lang={lang} d={d} c={p.confirm} labels={p.table} rows={rows} />}
    </>
  );
}
