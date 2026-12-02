import { accessLabel, nameOf } from "@/components/member/ServicesPanel";
import type { MembershipState } from "@/lib/data/membership";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { higherCategoryOnly, type MatrixRow } from "@/lib/membership/entitlements";
import styles from "./Dashboard.module.css";

type Props = {
  membership: Extract<MembershipState, { kind: "active" }>;
  matrix: MatrixRow[] | null;
  dict: Dictionary["portal"];
};

/**
 * "Huduma Zangu": the approved services the member holds, each with its approved access label, and the services only a
 * higher category holds, marked restricted. Usage is not tracked anywhere yet, so nothing here is a usage figure.
 * Everything comes from the server's entitlements, never from this file.
 */
export function UsagePanel({ membership, matrix, dict }: Props) {
  const h = dict.dash;
  const paid = membership.entitlements.filter((e) => e.key !== "member.profile");
  const higher = membership.category && matrix ? higherCategoryOnly(membership.category, membership.entitlements, matrix) : [];
  return (
    <section className={styles.card} aria-labelledby="db-services">
      <h2 id="db-services">{h.usage.title}</h2>
      {paid.length === 0 ? (
        <p role="status" className={styles.note}>{h.usage.none}</p>
      ) : (
        <>
          <p className={styles.usageLabel}>{h.usage.available}</p>
          <ul className={styles.names}>
            {paid.map((e) => (
              <li key={e.key}>
                <span>{nameOf(dict, e.key)}</span>
                <span className={styles.tag}>{accessLabel(dict, e)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {higher.length > 0 && (
        <>
          <h3 className={styles.groupTitle}>{dict.access.higherTitle}</h3>
          <ul className={`${styles.names} ${styles.locked}`}>
            {higher.map((m) => (
              <li key={`${m.category}:${m.key}`}>
                <span>{nameOf(dict, m.key)}</span>
                <span className={styles.tag}>{dict.access.needsHigher.replace("{category}", dict.categories[m.category])}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
