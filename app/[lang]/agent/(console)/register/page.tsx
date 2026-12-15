import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumb } from "@/components/Breadcrumb";
import { PageBanner } from "@/components/staff/DashboardBlocks";
import { RegisterPersonForm } from "@/components/agent/RegisterPersonForm";
import { Alert } from "@/components/forms/Alert";
import styles from "@/components/staff/Staff.module.css";
import { requireAgent } from "@/lib/auth/agent";
import { isLocale } from "@/lib/i18n/config";
import { agentPath } from "@/lib/agent/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).agent.register.title } : {};
}

export default async function RegisterPersonPage({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { agent } = await requireAgent(lang);
  const dict = getDictionary(lang);
  const a = dict.agent;
  const blocked = agent.status !== "active" ? a.state[agent.status as "suspended" | "ended"] : agent.people >= agent.limit ? a.dash.limit.replace("{max}", String(agent.limit)) : null;
  return (
    <>
      <div className={styles.crumb}><Breadcrumb label={dict.staff.panel.crumbLabel} items={[{ label: a.nav.dashboard, href: agentPath(lang) }, { label: a.register.title }]} /></div>
      <PageBanner title={a.register.title} text={a.register.text} />
      {/* The form stays mounted for its success message when the 50th person fills the last place. */}
      {blocked && <Alert kind="error">{blocked}</Alert>}
      {agent.status === "active" && <RegisterPersonForm lang={lang} dict={dict} />}
    </>
  );
}
