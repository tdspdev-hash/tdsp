import { PersonProfileForm } from "@/components/agent/PersonProfileForm";
import { personPage } from "@/lib/agent/page";

export default async function PersonProfilePage({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { id, person, dict } = await personPage(params);
  const fixed = person.application?.status === "submitted" || person.application?.status === "approved";
  return (
    <>
      <h1>{dict.portal.nav.profile}</h1>
      <PersonProfileForm personId={id} profile={person.profile} fixed={fixed} dict={{ join: dict.join, form: dict.form, accountPage: dict.accountPage, agent: dict.agent, portal: dict.portal }} />
    </>
  );
}
