import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BriefcaseBusiness, CheckCircle2, Clock, AlertTriangle, Plus } from "lucide-react";
import { PageHead } from "@/components/member/entrepreneurship/PageHead";
import { VerificationBadge } from "@/components/member/entrepreneurship/VerificationBadge";
import styles from "@/components/member/entrepreneurship/Entrepreneurship.module.css";
import { shortDate } from "@/components/member/membership/format";
import { RetryButton } from "@/components/member/notifications/RetryButton";
import { memberPath } from "@/components/member/sections";
import { requireMember } from "@/lib/auth/member";
import { getMyBusinesses } from "@/lib/data/businesses";
import { completionPercent } from "@/lib/entrepreneurship/config";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { newsPath } from "@/lib/navigation";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).portal.entrepreneurship.title } : {};
}

/** Ujasiriamali overview. Every number comes from the member's own records (get_my_businesses); with none, it says so. */
export default async function EntrepreneurshipOverview({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { membership } = await requireMember(lang);
  if (membership.kind !== "active") return null;
  const e = getDictionary(lang).portal.entrepreneurship;
  const o = e.overview;
  const base = memberPath(lang, "entrepreneurship");
  const state = await getMyBusinesses();

  const head = <PageHead title={e.title} text={e.intro} />;
  if (state.kind === "error") return <>{head}<div role="alert" className={styles.empty}><strong>{o.loadError}</strong><RetryButton label={o.retry} /></div></>;
  if (state.kind === "unavailable") return <>{head}<p role="status" className={styles.note}>{o.unavailable}</p></>;

  const rows = state.rows;
  const count = (f: (s: string) => boolean) => rows.filter((b) => f(b.verification_status)).length;
  const stats = [
    { key: "total", Icon: BriefcaseBusiness, n: rows.length, label: o.stats.total },
    { key: "verified", Icon: CheckCircle2, n: count((s) => s === "verified"), label: o.stats.verified },
    { key: "review", Icon: Clock, n: count((s) => s === "submitted" || s === "under_review"), label: o.stats.review },
    { key: "changes", Icon: AlertTriangle, n: count((s) => s === "requires_changes" || s === "rejected"), label: o.stats.changes },
  ] as const;
  const completion = rows.length ? Math.round(rows.reduce((t, b) => t + completionPercent(b), 0) / rows.length) : null;
  const shortcuts = [
    { href: `${base}/register`, label: e.menu.register }, { href: `${base}/businesses`, label: e.menu.businesses }, { href: `${base}/services`, label: e.menu.services },
    { href: `${base}/markets`, label: e.menu.markets }, { href: `${base}/training`, label: e.menu.training }, { href: `${base}/applications`, label: e.menu.applications },
  ];

  return (
    <>
      {head}
      <section className={styles.welcome}>
        <p className={styles.optional}>{e.optional}</p>
        <div className={styles.actionsRow}>
          <Link href={`${base}/register`} className={styles.btnGold}><Plus size={18} aria-hidden="true" />{o.registerCta}</Link>
          {rows.length > 0 && <Link href={`${base}/businesses`} className={styles.btnOutline}>{o.viewAll}</Link>}
        </div>
      </section>

      <ul className={styles.stats} aria-label={o.stats.label}>
        {stats.map(({ key, Icon, n, label }) => (
          <li key={key} className={`${styles.stat} ${styles[`stat_${key}`]}`} data-testid={`ent-stat-${key}`}>
            <span className={styles.statIcon}><Icon size={22} aria-hidden="true" /></span>
            <div><span>{label}</span><strong>{n}</strong></div>
          </li>
        ))}
      </ul>

      {rows.length === 0 && (
        <div className={styles.empty} role="status"><BriefcaseBusiness size={36} aria-hidden="true" /><strong>{o.emptyTitle}</strong><p>{o.emptyText}</p></div>
      )}

      <div className={styles.grid2}>
        <section className={styles.card} aria-labelledby="ent-completion">
          <h2 id="ent-completion">{o.completion}</h2>
          {completion === null ? <p className={styles.muted}>{o.completionNone}</p> : (
            <>
              <p className={styles.meterText}><span>{completion}%</span></p>
              <div className={styles.meter} role="progressbar" aria-valuenow={completion} aria-valuemin={0} aria-valuemax={100} aria-label={o.completion}><span style={{ width: `${completion}%` }} /></div>
              <p className={styles.hint} style={{ marginTop: "var(--space-2)" }}>{o.completionNote}</p>
            </>
          )}
        </section>
        <section className={styles.card} aria-labelledby="ent-verification">
          <h2 id="ent-verification">{o.verificationTitle}</h2>
          {rows.length === 0 ? <p className={styles.muted}>{o.verificationNone}</p> : (
            <ul className={styles.plain}>
              {rows.slice(0, 4).map((b) => <li key={b.id}><Link href={`${base}/businesses/${b.id}`}>{b.business_name}</Link><VerificationBadge status={b.verification_status} label={e.status[b.verification_status]} /></li>)}
            </ul>
          )}
        </section>
        <section className={styles.card} aria-labelledby="ent-recent">
          <h2 id="ent-recent">{o.recentTitle}</h2>
          {rows.length === 0 ? <p className={styles.muted}>{o.recentEmpty}</p> : (
            <ul className={styles.plain}>
              {rows.slice(0, 3).map((b) => <li key={b.id}><span>{b.business_name}</span><span className={styles.muted}>{shortDate(lang, b.updated_at)}</span></li>)}
            </ul>
          )}
        </section>
        <section className={styles.card} aria-labelledby="ent-shortcuts">
          <h2 id="ent-shortcuts">{o.shortcutsTitle}</h2>
          <ul className={styles.shortcuts}>{shortcuts.map((s) => <li key={s.href}><Link href={s.href}>{s.label}</Link></li>)}</ul>
        </section>
      </div>

      <section className={styles.card} aria-labelledby="ent-opps">
        <h2 id="ent-opps">{o.opportunitiesTitle}</h2>
        <p className={styles.muted}>{o.opportunitiesEmpty}</p>
        <Link href={`${newsPath(lang)}#fursa`} className={styles.btnOutline}>{o.opportunitiesLink}</Link>
      </section>
    </>
  );
}
