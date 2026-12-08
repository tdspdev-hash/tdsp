import { notFound, redirect } from "next/navigation";
import { agentPath } from "@/lib/agent/config";
import { isLocale } from "@/lib/i18n/config";

export default async function AgentIndex({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  redirect(agentPath(lang));
}
