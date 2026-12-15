import { DashboardCard } from "./DashboardSectionHeader";
import { DashboardEmptyState } from "./DashboardEmptyState";
import styles from "./StaffDashboard.module.css";

export type ActivityRow = { id: string; primary: string; secondary: string; badge?: { label: string; tone: "ok" | "wait" | "bad" | "plain" } };
/** ok: rows; empty: nothing yet; error: the request failed; hidden: the person may not see this. */
export type ActivityState = "ok" | "empty" | "error" | "hidden";

/** A short list of recent records (applications, administrative actions) with honest empty, error and no-access states. */
export function DashboardActivity({ id, title, note, href, linkLabel, state, rows, emptyText, errorText, hiddenText }: { id: string; title: string; note: string; href?: string; linkLabel?: string; state: ActivityState; rows: ActivityRow[]; emptyText: string; errorText: string; hiddenText: string }) {
  return (
    <DashboardCard id={id} title={title} note={note} href={state === "hidden" ? undefined : href} linkLabel={linkLabel}>
      {state === "error" ? <DashboardEmptyState tone="error" text={errorText} />
        : state === "hidden" ? <DashboardEmptyState text={hiddenText} />
        : state === "empty" || rows.length === 0 ? <DashboardEmptyState text={emptyText} />
        : (
          <ul className={styles.rows}>
            {rows.map((r) => (
              <li key={r.id}>
                <span className={styles.main}><strong>{r.primary}</strong><small>{r.secondary}</small></span>
                {r.badge && <span className={styles.pill} data-tone={r.badge.tone}>{r.badge.label}</span>}
              </li>
            ))}
          </ul>
        )}
    </DashboardCard>
  );
}
