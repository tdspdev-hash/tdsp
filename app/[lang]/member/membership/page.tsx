import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumb } from "@/components/Breadcrumb";
import pm from "@/components/member/Profile.module.css";
import { BenefitsCard, DocumentsCard, HistoryCard, InfoCard, JourneyCard, PaymentsCard, SupportStrip } from "@/components/member/membership/MembershipCards";
import { MembershipHero } from "@/components/member/membership/MembershipHero";
import { MembershipTabs } from "@/components/member/membership/MembershipTabs";
import styles from "@/components/member/membership/Membership.module.css";
import { memberPath } from "@/components/member/sections";
import { getDemoMembershipDocuments } from "@/lib/demo-data/membership";
import { requireMember } from "@/lib/auth/member";
import { buildJourney, getOwnReviewedAt } from "@/lib/data/membership-journey";
import { getOwnProfile } from "@/lib/data/profile";
import { getOwnBilling } from "@/lib/data/payment";
import { PackageSection } from "@/components/account/PackageSection";
import { shortDate } from "@/components/member/membership/format";
import { tsh } from "@/lib/membership/fees";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).portal.nav.membership } : {};
}

/** My Membership: the member's own record, benefits TDSP has approved for their category, and their verified journey. */
export default async function MembershipPage({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { user, membership } = await requireMember(lang);
  if (membership.kind !== "active") return null;
  const [profile, reviewedAt, billing] = await Promise.all([getOwnProfile(user.id), getOwnReviewedAt(user.id), getOwnBilling()]);
  const d = getDictionary(lang).portal;
  const p = d.membershipPage;
  const steps = buildJourney(membership, reviewedAt);
  const location = profile ? [profile.ward, profile.district, profile.region].filter(Boolean).join(", ") : null;
  const tabs = [
    { id: "mp-overview", label: p.tabs.overview },
    { id: "mp-benefits", label: p.tabs.benefits },
    { id: "mp-payments", label: p.tabs.payments },
    { id: "mp-documents", label: p.tabs.documents },
    { id: "mp-history", label: p.tabs.history },
  ];

  return (
    <>
      <div className={pm.crumb}>
        <Breadcrumb label={p.crumbLabel} items={[{ label: d.nav.dashboard, href: memberPath(lang, "dashboard") }, { label: d.nav.membership }]} />
      </div>
      <div className={pm.titleBlock}>
        <h1>{d.nav.membership}</h1>
        <p className={pm.sub}>{p.subtitle}</p>
      </div>
      <MembershipHero lang={lang} membership={membership} dict={d} />
      <MembershipTabs tabs={tabs} label={p.tabsLabel} />
      <div className={styles.row}>
        <InfoCard lang={lang} membership={membership} location={location} dict={d} />
        <BenefitsCard membership={membership} dict={d} />
      </div>
      <div className={`${styles.row} ${styles.rowJourney}`}>
        <JourneyCard lang={lang} steps={steps} dict={d} />
        <DocumentsCard dict={d} letterHref={membership.kind === "active" ? `/${lang}/member/membership/letter` : undefined} demo={getDemoMembershipDocuments(membership.memberNumber ?? null)} />
      </div>
      <div className={styles.row}>
        <PaymentsCard dict={d}>
          {billing.kind === "found" && (() => {
            const f = getDictionary(lang).accountPage.member.free;
            const mem = getDictionary(lang).accountPage.member;
            const b = billing.billing;
            const reviewing = b.payment?.status === "submitted" && b.payment.plan !== null;
            const cycle = membership.billingCycle === "monthly" ? f.monthly : f.yearly;
            return (
              <>
                {membership.category && membership.validUntil && (
                  <p data-testid="active-line">{f.activeLine.replace("{package}", f.cats[membership.category]).replace("{cycle}", cycle).replace("{date}", shortDate(lang, membership.validUntil))}</p>
                )}
                {membership.inGrace && membership.validUntil && membership.graceUntil && (
                  <p role="status" data-testid="grace-line"><strong>{f.graceLine.replace("{date}", shortDate(lang, membership.validUntil)).replace("{until}", shortDate(lang, membership.graceUntil))}</strong></p>
                )}
                <h3>{f.renewHint}</h3>
                <PackageSection lang={lang} userId={user.id} fees={b.fees} selection={b.selection} payment={b.payment} reviewing={reviewing} lapsed={false} dict={{ free: f, payment: mem.payment, categories: d.categories }} />
                {b.history.length > 0 && (
                  <ul>
                    {b.history.map((x, i) => <li key={i}>{tsh(x.amount)}: {x.joining > 0 ? mem.payment.forJoining : `${mem.payment.forPackage}${x.category ? ` ${f.cats[x.category]}` : ""}`}, {x.paidOn}, {mem.payment.status[x.status]}</li>)}
                  </ul>
                )}
              </>
            );
          })()}
        </PaymentsCard>
        <HistoryCard lang={lang} steps={steps} dict={d} />
      </div>
      <SupportStrip dict={d} />
    </>
  );
}
