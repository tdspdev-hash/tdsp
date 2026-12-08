import { PersonStatus } from "@/components/agent/PersonStatus";
import { RequestsView } from "@/components/member/requests/RequestsView";
import { personPage } from "@/lib/agent/page";
import { SERVICE_TYPES } from "@/lib/service-requests/config";

export default async function PersonRequestsPage({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang, id, person, dict, base } = await personPage(params);
  if (person.membership.kind !== "active") return <PersonStatus id={id} person={person} dict={dict} />;
  return <RequestsView lang={lang} title={dict.portal.nav.requests} dict={dict.portal.requestsPage} rows={person.requests} allowed={[...SERVICE_TYPES]} mode="live" base={`${base}/service-requests`} available clientId={id} />;
}
