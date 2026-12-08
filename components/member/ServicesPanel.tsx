import type { Entitlement, MatrixRow } from "@/lib/membership/entitlements";
import { higherCategoryOnly } from "@/lib/membership/entitlements";
import type { MembershipCategoryKey } from "@/lib/membership/categories";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import styles from "./Member.module.css";

type Props = {
  category: MembershipCategoryKey | null;
  entitlements: Entitlement[];
  matrix: MatrixRow[] | null;
  dict: Dictionary["portal"];
};

export const nameOf = (dict: Dictionary["portal"], key: string) => (dict.access.names as Record<string, string>)[key] ?? key;

export function accessLabel(dict: Dictionary["portal"], e: Pick<Entitlement, "access" | "usageLimit" | "limitPeriod">) {
  if (e.access === "unlimited") return dict.access.unlimited;
  const base = dict.access.limited;
  if (e.usageLimit && e.limitPeriod) {
    return `${base}: ${dict.access.limitedOf.replace("{n}", String(e.usageLimit)).replace("{period}", dict.access.periods[e.limitPeriod])}`;
  }
  return base;
}

/**
 * "My services": what the SERVER says this member's approved category includes, plus (when TDSP has approved
 * them) what only higher categories include. Display only: every real operation is enforced in the database.
 * Until TDSP approves a mapping nothing but the profile appears, and the panel says so.
 */
export function ServicesPanel({ category, entitlements, matrix, dict }: Props) {
  const a = dict.access;
  const paid = entitlements.filter((e) => e.key !== "member.profile");
  const higher = category && matrix ? higherCategoryOnly(category, entitlements, matrix) : [];
  return (
    <section className={styles.card} aria-labelledby="db-services">
      <h2 id="db-services">{a.title}</h2>
      <p>{a.intro}</p>
      {paid.length === 0 && (
        <>
          <p><span className={styles.pendingTag}>{a.awaitingApproval}</span></p>
          <p role="status" className={styles.muted}>{a.pending}</p>
        </>
      )}
      <h3 className={styles.groupTitle}>{a.includedTitle}</h3>
      <ul className={styles.services}>
        {entitlements.map((e) => (
          <li key={e.key}>
            <span>{nameOf(dict, e.key)}</span>
            <span className={styles.tag}>{accessLabel(dict, e)}</span>
          </li>
        ))}
      </ul>
      {higher.length > 0 && (
        <>
          <h3 className={styles.groupTitle}>{a.higherTitle}</h3>
          <p className={styles.muted}>{a.higherText}</p>
          <ul className={styles.services}>
            {higher.map((m) => (
              <li key={`${m.category}:${m.key}`} className={styles.locked}>
                <span>{nameOf(dict, m.key)}</span>
                <span className={styles.tag}>{a.needsHigher.replace("{category}", dict.categories[m.category])}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
