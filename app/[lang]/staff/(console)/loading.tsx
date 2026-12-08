import styles from "@/components/staff/Staff.module.css";

export default function StaffLoading() {
  return (
    <div className={styles.stats} aria-busy="true">
      {[0, 1, 2, 3].map((i) => <div key={i} className={styles.skeleton} />)}
    </div>
  );
}
