import type { ProjectFunding, ProjectFundUse } from "@/lib/data/projects";
import { formatTzs } from "@/lib/funding/format";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import styles from "./FundUseStatement.module.css";

type Dict = Dictionary["projectsPage"]["funding"];

/**
 * "How the funds were used" for a COMPLETED project. It exists only when staff typed the lines from TDSP's records and a
 * second person published them (migration 0028); the database returns nothing otherwise, so nothing is shown. The collected
 * figure is the verified money from the funding block; whatever is not yet used is shown as such, never hidden.
 */
export function FundUseStatement({ use, funding, d }: { use: ProjectFundUse; funding: ProjectFunding | null; d: Dict }) {
  const money = (n: number) => formatTzs(n, d.currency);
  const unspent = funding ? Math.max(funding.received - use.used, 0) : 0;
  return (
    <section className={styles.box} aria-labelledby="pd-use" data-testid="fund-use">
      <h2 id="pd-use" className={styles.h}>{d.use.title}</h2>
      <p className={styles.intro}>{d.use.intro}</p>
      <table className={styles.table}>
        <thead><tr><th scope="col">{d.use.item}</th><th scope="col" className={styles.num}>{d.use.amount}</th></tr></thead>
        <tbody>
          {use.lines.map((l, i) => (
            <tr key={i}><td data-label={d.use.item}>{l.text}</td><td className={styles.num} data-label={d.use.amount}>{money(l.amount)}</td></tr>
          ))}
        </tbody>
        <tfoot>
          <tr><th scope="row">{d.use.total}</th><td className={styles.num}>{money(use.used)}</td></tr>
          {funding && <tr><th scope="row">{d.use.collected}</th><td className={styles.num}>{money(funding.received)}</td></tr>}
          {funding && unspent > 0 && <tr><th scope="row">{d.use.unspent}</th><td className={styles.num}>{money(unspent)}</td></tr>}
        </tfoot>
      </table>
      <p className={styles.note}>{d.use.note}</p>
    </section>
  );
}
