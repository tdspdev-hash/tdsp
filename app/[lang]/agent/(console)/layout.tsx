import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AgentShell } from "@/components/agent/AgentShell";
import { agentPath } from "@/lib/agent/config";
import { requireAgent } from "@/lib/auth/agent";
import { getOwnAvatar } from "@/lib/data/avatar";
import { getOwnProfile } from "@/lib/data/profile";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AgentLayout({ children, params }: { children: React.ReactNode; params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { user } = await requireAgent(lang);
  const dict = getDictionary(lang);
  const a = dict.agent;
  const avatarUrl = (await getOwnAvatar(user.id))?.url ?? null;
  const name = (await getOwnProfile(user.id))?.full_name ?? user.email ?? "";
  const items = [
    ...(["dashboard", "register"] as const).map((key) => ({ key: key as string, href: agentPath(lang, key), label: a.nav[key] as string })),
    { key: "profile", href: agentPath(lang, "profile"), label: dict.portal.nav.profile as string },
  ];
  return <AgentShell lang={lang} name={name} avatarUrl={avatarUrl} items={items}>{children}</AgentShell>;
}
