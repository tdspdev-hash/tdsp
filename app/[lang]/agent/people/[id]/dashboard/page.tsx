import { PersonStatus } from "@/components/agent/PersonStatus";
import { MemberDashboard } from "@/components/member/dashboard/MemberDashboard";
import { personPage } from "@/lib/agent/page";
import { getApprovedMatrix } from "@/lib/data/membership";

/** The same dashboard the member sees, fed with the assigned person's own record. */
export default async function PersonDashboard({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang, id, person, dict, base } = await personPage(params);
  const m = person.membership;
  if (m.kind !== "active") return <PersonStatus id={id} person={person} dict={dict} />;
  // The category comparison is a members-only read; an agent who is not a member simply does not get it.
  const matrix = await getApprovedMatrix();
  return <MemberDashboard lang={lang} base={base} membership={m} matrix={matrix} notifications={{ kind: "available", value: person.notifications.slice(0, 3) }} dict={dict.portal} name={person.profile.full_name} />;
}
