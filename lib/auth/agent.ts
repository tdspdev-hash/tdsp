import "server-only";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/server";
import { getAgentState } from "@/lib/data/agent";
import type { Locale } from "@/lib/i18n/config";

/**
 * Gate for every agent page (call it in each page, not only the layout). Visitors are sent to sign in; a signed-in
 * person who was never appointed gets a plain 404. A suspended or ended agent keeps the shell but sees no people.
 */
export async function requireAgent(lang: Locale) {
  const user = await requireUser(lang);
  const agent = await getAgentState();
  if (agent.status === "none") notFound();
  return { user, agent };
}
