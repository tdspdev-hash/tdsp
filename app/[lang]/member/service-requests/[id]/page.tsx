import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumb } from "@/components/Breadcrumb";
import { shortDate } from "@/components/member/membership/format";
import pm from "@/components/member/Profile.module.css";
import { RetryButton } from "@/components/member/notifications/RetryButton";
import { StatusBadge } from "@/components/member/requests/StatusBadge";
import styles from "@/components/member/requests/Requests.module.css";
import { memberPath } from "@/components/member/sections";
import { requireMember } from "@/lib/auth/member";
import { getMyRequest } from "@/lib/data/service-requests";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";

type Props = { params: Promise<{ lang: string; id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).portal.nav.requests } : {};
}

/** One of the member's OWN requests. Someone else's id and an unknown id are both a 404: nothing is revealed. */
export default async function RequestDetailPage({ params }: Props) {
  const { lang, id } = await params;
  if (!isLocale(lang)) notFound();
  const { membership } = await requireMember(lang);
  if (membership.kind !== "active") return null;
  const d = getDictionary(lang).portal;
  const p = d.requestsPage;
  const t = p.detail;
  const base = memberPath(lang, "service-requests");
  const res = await getMyRequest(membership, id);
  if (res !== "error" && !res.request) notFound();

  const crumb = (current: string) => (
    <div className={pm.crumb}>
      <Breadcrumb label={p.crumbLabel} items={[{ label: d.nav.dashboard, href: memberPath(lang, "dashboard") }, { label: d.nav.requests, href: base }, { label: current }]} />
    </div>
  );
  if (res === "error") {
    return (
      <>
        {crumb(d.nav.requests)}
        <div role="alert" className={styles.empty}><strong>{t.loadError}</strong><RetryButton label={p.retry} /></div>
      </>
    );
  }
  const r = res.request!;
  const demo = res.mode === "demo";

  return (
    <div className={styles.detail}>
      {crumb(r.reference)}
      <div className={pm.titleBlock}><h1>{r.reference}</h1><p className={pm.sub}>{r.subject}</p></div>
      <section className={styles.detailCard} aria-labelledby="rd-info">
        <h2 id="rd-info">{t.reference}: {r.reference}</h2>
        <dl className={styles.detailRows}>
          <div><dt>{t.service}</dt><dd>{p.types[r.type]}</dd></div>
          <div><dt>{t.subject}</dt><dd>{r.subject}</dd></div>
          <div><dt>{t.date}</dt><dd>{shortDate(lang, r.createdAt)}</dd></div>
          <div><dt>{t.status}</dt><dd><StatusBadge status={r.status} label={p.statuses[r.status]} /></dd></div>
          <div><dt>{t.stage}</dt><dd>{r.stage ?? p.noStage}</dd></div>
          {r.updatedAt && <div><dt>{t.updated}</dt><dd>{shortDate(lang, r.updatedAt)}</dd></div>}
        </dl>
      </section>
      <section className={styles.detailCard} aria-labelledby="rd-desc">
        <h2 id="rd-desc">{t.description}</h2>
        <p className={styles.detailText}>{r.description ?? t.noDescription}</p>
      </section>
      <section className={styles.detailCard} aria-labelledby="rd-hist">
        <h2 id="rd-hist">{demo ? t.demoHistory : t.history}</h2>
        {demo && r.demoHistory ? (
          <ul className={styles.timeline}>
            {r.demoHistory.map((h) => <li key={h.at}><span>{shortDate(lang, h.at)}</span><StatusBadge status={h.status} label={p.statuses[h.status]} /></li>)}
          </ul>
        ) : (
          <p className={styles.detailText}>{t.noHistory}</p>
        )}
      </section>
      <p><Link href={base} className={styles.backLink}>{t.back}</Link></p>
    </div>
  );
}
