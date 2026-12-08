import Link from "next/link";
import { ArrowRight, ClipboardList, MinusCircle } from "lucide-react";
import type { DemoUsage } from "@/lib/demo-data/dashboard";
import { accessLabel, nameOf } from "@/components/member/ServicesPanel";
import type { MembershipState } from "@/lib/data/membership";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { higherCategoryOnly, type MatrixRow } from "@/lib/membership/entitlements";
import styles from "./Dashboard.module.css";

type Props = {
  base: string;
  membership: Extract<MembershipState, { kind: "active" }>;
  matrix: MatrixRow[] | null;
  dict: Dictionary["portal"];
  demoUsage?: DemoUsage | null;
};

/**
 * "Huduma Zangu": the approved services the member holds, each with its approved access label, and the services only a
 * higher category holds, marked restricted. Usage is not tracked anywhere yet, so nothing here is a usage figure.
 * Everything comes from the server's entitlements, never from this file.
 */
export function UsagePanel({ base, membership, matrix, dict, demoUsage }: Props) {
  const h = dict.dash;
  const paid = membership.entitlements.filter((e) => e.key !== "member.profile");
  const higher = membership.category && matrix ? higherCategoryOnly(membership.category, membership.entitlements, matrix) : [];
  return (
    <section className={`${styles.card} ${styles.panel}`} aria-labelledby="db-services">
      <h2 id="db-services" className={styles.panelTitle}>{h.usage.title}</h2>
      <Link href={`${base}/membership#mp-benefits`} className={styles.panelLink}>
        {h.learnServices} <ArrowRight size={16} aria-hidden="true" />
      </Link>
      {paid.length === 0 ? (
        <div role="status" className={styles.emptyBox}>
          <span className={styles.emptyArt} aria-hidden="true"><ClipboardList size={64} strokeWidth={1.4} /><MinusCircle className={styles.emptyBadge} size={24} /></span>
          <p>{h.usage.none}</p>
        </div>
      ) : (
        <div className={styles.panelBody}>
          {demoUsage && (
            <div className={styles.usageRing}>
              <div className={styles.ringBox}>
                <div className={styles.ring} style={{ background: `conic-gradient(var(--color-brand) ${demoUsage.percent}%, #cfe8d6 0)` }} role="img" aria-label={`${h.usage.rate} ${demoUsage.percent}%`}><span>{demoUsage.percent}%</span></div>
                <small>{h.usage.rate}</small>
              </div>
              <div className={styles.ringFacts}>
                <small>{h.usage.countLabel}</small>
                <strong>{paid.length} / {paid.length + higher.length}</strong>
              </div>
            </div>
          )}
          <p className={styles.usageLabel}>{h.usage.available}</p>
          <ul className={styles.names}>
            {paid.map((e) => (
              <li key={e.key}>
                <span>{nameOf(dict, e.key)}</span>
                <span className={styles.tag}>{accessLabel(dict, e)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {higher.length > 0 && (
        <div className={styles.panelBody}>
          <h3 className={styles.groupTitle}>{dict.access.higherTitle}</h3>
          <ul className={`${styles.names} ${styles.locked}`}>
            {higher.map((m) => (
              <li key={`${m.category}:${m.key}`}>
                <span>{nameOf(dict, m.key)}</span>
                <span className={styles.tag}>{dict.access.needsHigher.replace("{category}", dict.categories[m.category])}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
