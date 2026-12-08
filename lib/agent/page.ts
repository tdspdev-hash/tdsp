import "server-only";
import { notFound } from "next/navigation";
import { requireAgent } from "@/lib/auth/agent";
import { getPerson } from "@/lib/data/agent";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { personPath } from "./config";

/**
 * Every assisted-view page starts here. The agent keeps their own session; the database answers only for a person
 * assigned to them, so changing the id in the address gives a 404.
 */
export async function personPage(params: Promise<{ lang: string; id: string }>) {
  const { lang, id } = await params;
  if (!isLocale(lang)) notFound();
  const { user, agent } = await requireAgent(lang);
  if (agent.status !== "active") notFound();
  const person = await getPerson(id);
  if (!person) notFound();
  return { lang, id, user, person, dict: getDictionary(lang), base: personPath(lang, id) };
}
