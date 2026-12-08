import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import styles from "@/components/agent/Agent.module.css";
import { AgentShell } from "@/components/agent/AgentShell";
import { agentPath } from "@/lib/agent/config";
import { personPage } from "@/lib/agent/page";
import { getOwnAvatar } from "@/lib/data/avatar";
import { getOwnProfile } from "@/lib/data/profile";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

/** The person's dashboard sections. Settings, password and private details are deliberately absent. */
const SECTIONS = ["dashboard", "profile", "membership", "requests", "markets", "training", "documents", "notifications"] as const;

export default async function PersonLayout({ children, params }: { children: React.ReactNode; params: Promise<{ lang: string; id: string }> }) {
  const { lang, user, person, dict, base } = await personPage(params);
  const a = dict.agent;
  const name = (await getOwnProfile(user.id))?.full_name ?? user.email ?? "";
  const avatarUrl = (await getOwnAvatar(user.id))?.url ?? null;
  const items = SECTIONS.map((key) => ({ key, href: `${base}/${key === "requests" ? "service-requests" : key}`, label: dict.portal.nav[key] }));
  const banner = (
    <div className={styles.banner} role="note">
      <p>{a.view.banner.replace("{name}", person.profile.full_name)}</p>
      <Link href={agentPath(lang)}><ArrowLeft size={18} aria-hidden="true" />{a.view.back}</Link>
    </div>
  );
  return <AgentShell lang={lang} name={name} avatarUrl={avatarUrl} items={items} banner={banner}>{children}</AgentShell>;
}
