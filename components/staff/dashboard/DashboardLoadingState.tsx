import styles from "./StaffDashboard.module.css";

/** Skeleton shown while the dashboard's data loads (used by dashboard/loading.tsx). */
export function DashboardLoadingState() {
  return (
    <div className={styles.dash} aria-busy="true" aria-live="polite">
      <div className={styles.skel} style={{ height: 84 }} />
      <ul className={styles.stats} aria-hidden="true">{[0, 1, 2, 3, 4, 5].map((i) => <li key={i} className={styles.skel} style={{ height: 92 }} />)}</ul>
      <div className={`${styles.pair}`} aria-hidden="true"><div className={styles.skel} style={{ height: 300 }} /><div className={styles.skel} style={{ height: 300 }} /></div>
    </div>
  );
}
