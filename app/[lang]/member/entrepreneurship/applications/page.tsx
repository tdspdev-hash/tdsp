import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/member/entrepreneurship/PageHead";
import { VerificationBadge } from "@/components/member/entrepreneurship/VerificationBadge";
import styles from "@/components/member/entrepreneurship/Entrepreneurship.module.css";
import { shortDate } from "@/components/member/membership/format";
import { RetryButton } from "@/components/member/notifications/RetryButton";
import { StatusBadge } from "@/components/member/requests/StatusBadge";
import { memberPath } from "@/components/member/sections";
import { requireMember } from "@/lib/auth/member";
import { getMyBusinesses } from "@/lib/data/businesses";
import { getMyRequests } from "@/lib/data/service-requests";
import { groupOf, type ServiceType } from "@/lib/service-requests/config";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";

type Props = { params: Promise<{ lang: string }> };
/** Service types that concern business development. Membership and "other" requests stay only in Maombi ya Huduma. */
const RELATED: ServiceType[] = ["project", "financial_linkage", "market", "training"];

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).portal.entrepreneurship.applications.title } : {};
}

/**
 * My Applications: business-profile submissions (from the businesses table) and the business-related service requests, READ from the existing
 * service-request infrastructure (nothing is copied or duplicated). A request has no link to a business yet, so the business column says so.
 */
export default async function EntrepreneurshipApplicationsPage({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { membership } = await requireMember(lang);
  if (membership.kind !== "active") return null;
  const d = getDictionary(lang).portal;
  const a = d.entrepreneurship.applications;
  const rq = d.requestsPage;
  const base = memberPath(lang, "entrepreneurship");
  const [biz, reqs] = await Promise.all([getMyBusinesses(), getMyRequests(membership)]);
  const submitted = biz.kind === "available" ? biz.rows.filter((b) => b.verification_status !== "draft" && b.submitted_at) : [];
  const related = reqs.kind === "available" ? reqs.rows.filter((r) => RELATED.includes(r.type)) : [];

  return (
    <>
      <PageHead title={a.title} text={a.intro} />
      <section className={styles.card} aria-labelledby="ent-ap-profiles">
        <h2 id="ent-ap-profiles">{a.profilesTitle}</h2>
        {biz.kind === "error" ? <div role="alert"><p>{a.loadError}</p><RetryButton label={a.retry} /></div>
          : submitted.length === 0 ? <p className={styles.muted}>{a.profilesEmpty}</p>
          : <ul className={styles.plain} aria-label={a.profilesTitle}>
              {submitted.map((b) => (
                <li key={b.id}>
                  <span><strong>{b.business_name}</strong> <span className={styles.muted}>· {shortDate(lang, b.submitted_at!)}</span></span>
                  <VerificationBadge status={b.verification_status} label={d.entrepreneurship.status[b.verification_status]} />
                  <Link href={`${base}/businesses/${b.id}`}>{a.view}<span className={styles.srOnly}> {b.business_name}</span></Link>
                </li>
              ))}
            </ul>}
      </section>

      <section aria-labelledby="ent-ap-requests" className={styles.shell}>
        <h2 id="ent-ap-requests" style={{ margin: 0, color: "var(--color-forest)" }}>{a.requestsTitle}</h2>
        <p className={styles.hint}>{a.requestsNote}</p>
        {reqs.kind === "error" ? <div role="alert" className={styles.empty}><strong>{a.loadError}</strong><RetryButton label={a.retry} /></div>
          : related.length === 0 ? <div className={styles.empty} role="status"><p>{a.requestsEmpty}</p></div>
          : (
            <>
              <div className={styles.tableWrap}>
                <table aria-label={a.listLabel}>
                  <thead><tr>{(["ref", "business", "type", "date", "status", "update", "action"] as const).map((c) => <th key={c} scope="col">{a.cols[c]}</th>)}</tr></thead>
                  <tbody>
                    {related.map((r) => (
                      <tr key={r.id}>
                        <td>{r.reference}</td><td className={styles.muted}>{a.noBusiness}</td><td>{rq.types[r.type]}</td><td>{shortDate(lang, r.createdAt)}</td>
                        <td><StatusBadge status={r.status} label={rq.badge[groupOf(r.status)]} /></td>
                        <td>{r.stage ?? rq.noStage}</td>
                        <td><Link className={styles.btnOutline} href={`${memberPath(lang, "service-requests")}/${r.id}`}>{a.view}<span className={styles.srOnly}> {r.reference}</span></Link></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className={`${styles.cards} ${styles.mobileOnly}`} aria-label={a.listLabel}>
                {related.map((r) => (
                  <li key={r.id} className={styles.bizCard}>
                    <div className={styles.bizHead}><h3>{r.reference}</h3><StatusBadge status={r.status} label={rq.badge[groupOf(r.status)]} /></div>
                    <dl className={styles.facts}>
                      <div><dt>{a.cols.business}</dt><dd>{a.noBusiness}</dd></div>
                      <div><dt>{a.cols.type}</dt><dd>{rq.types[r.type]}</dd></div>
                      <div><dt>{a.cols.date}</dt><dd>{shortDate(lang, r.createdAt)}</dd></div>
                      <div><dt>{a.cols.update}</dt><dd>{r.stage ?? rq.noStage}</dd></div>
                    </dl>
                    <div className={styles.cardActions}><Link className={styles.btnOutline} href={`${memberPath(lang, "service-requests")}/${r.id}`}>{a.view}<span className={styles.srOnly}> {r.reference}</span></Link></div>
                  </li>
                ))}
              </ul>
            </>
          )}
        <Link href={memberPath(lang, "service-requests")} className={styles.btnOutline} style={{ justifySelf: "start" }}>{a.openAll}</Link>
      </section>
    </>
  );
}
