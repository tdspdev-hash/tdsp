import Link from "next/link";
import { HandCoins } from "lucide-react";
import type { ProjectFunding } from "@/lib/data/projects";
import { formatDay, formatTzs } from "@/lib/funding/format";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { contactPath } from "@/lib/navigation";
import styles from "./FundingProgress.module.css";

type Dict = Dictionary["projectsPage"]["funding"];

/**
 * Funding progress of one TDSP project: needed, collected (verified money only), remaining, percentage and a bar.
 * "card" is the short form on the project list; "detail" adds the figures, the deadline and the Give Us Funds button.
 * The button opens the existing contact form for this project (nothing is paid on the website) and shows only while
 * funding is active and the target is not yet reached.
 */
export function FundingProgress({ lang, slug, funding: f, d, variant }: { lang: Locale; slug: string; funding: ProjectFunding; d: Dict; variant: "card" | "detail" }) {
  const money = (n: number) => formatTzs(n, d.currency);
  const percent = d.percentFunded.replace("{n}", String(f.percent));
  const bar = (
    <div className={styles.barWrap}>
      <div className={styles.bar} role="progressbar" aria-label={d.barLabel} aria-valuemin={0} aria-valuemax={100} aria-valuenow={f.percent} aria-valuetext={percent}>
        <span className={styles.fill} style={{ width: `${f.percent}%` }} />
      </div>
      <strong className={styles.percent}>{percent}</strong>
    </div>
  );

  if (variant === "card") {
    return (
      <div className={styles.card} data-testid="funding-card">
        {bar}
        <p className={styles.line}>{money(f.received)} / {money(f.target)}</p>
      </div>
    );
  }

  const contributions = f.contributors === 1 ? d.contributionsOne : d.contributions.replace("{n}", String(f.contributors));
  const canGive = f.state === "active" && f.status === "open";
  const notice = f.status === "funded" ? d.funded : f.state === "paused" ? d.paused : f.state === "closed" ? d.closed : null;
  return (
    <section className={styles.detail} aria-labelledby="pd-funding" data-testid="funding-detail">
      <h2 id="pd-funding" className={styles.h}>{d.title}</h2>
      {bar}
      <dl className={styles.figures}>
        <div><dt>{d.needed}</dt><dd>{money(f.target)}</dd></div>
        <div><dt>{d.collected}</dt><dd>{money(f.received)}</dd></div>
        <div><dt>{d.remaining}</dt><dd>{money(f.remaining)}</dd></div>
      </dl>
      <p className={styles.meta}>
        {contributions}
        {f.deadline && <> · {d.deadline}: {formatDay(f.deadline, lang)}</>}
      </p>
      {notice && <p className={styles.notice} role="status">{notice}</p>}
      <p className={styles.small}>{d.verifiedNote}</p>
      {canGive && (
        <div className={styles.give}>
          <Link href={`${contactPath(lang)}?project=${encodeURIComponent(slug)}`} className={styles.button}>
            <HandCoins size={20} aria-hidden="true" />
            {d.give}
          </Link>
          <p className={styles.small}>{d.giveHint}</p>
        </div>
      )}
    </section>
  );
}
