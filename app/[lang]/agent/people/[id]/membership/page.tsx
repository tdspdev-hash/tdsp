import { PersonStatus } from "@/components/agent/PersonStatus";
import { BenefitsCard, HistoryCard, InfoCard, JourneyCard } from "@/components/member/membership/MembershipCards";
import { MembershipHero } from "@/components/member/membership/MembershipHero";
import styles from "@/components/member/membership/Membership.module.css";
import { personPage } from "@/lib/agent/page";
import { buildJourney } from "@/lib/data/membership-journey";

export default async function PersonMembershipPage({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang, id, person, dict } = await personPage(params);
  const m = person.membership;
  if (m.kind !== "active") return <PersonStatus id={id} person={person} dict={dict} />;
  const d = dict.portal;
  const steps = buildJourney(m, person.application?.reviewedAt ?? null);
  const location = [person.profile.ward, person.profile.district, person.profile.region].filter(Boolean).join(", ");
  return (
    <>
      <h1>{d.nav.membership}</h1>
      <MembershipHero lang={lang} membership={m} dict={d} />
      <div className={styles.row}>
        <InfoCard lang={lang} membership={m} location={location || null} dict={d} />
        <BenefitsCard membership={m} dict={d} />
      </div>
      <div className={styles.row}>
        <JourneyCard lang={lang} steps={steps} dict={d} />
        <HistoryCard lang={lang} steps={steps} dict={d} />
      </div>
    </>
  );
}
