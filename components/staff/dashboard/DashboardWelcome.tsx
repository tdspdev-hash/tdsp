import { ShieldCheck } from "lucide-react";
import styles from "./StaffDashboard.module.css";

/** The signed-in staff member's own name (never hard-coded), today's date in Tanzania, and their role. */
export function DashboardWelcome({ greeting, sub, date, role }: { greeting: string; sub: string; date: string; role: string }) {
  return (
    <header className={styles.welcome}>
      <div className={styles.welcomeText}>
        <p className={styles.date}>{date}</p>
        <h1 className={styles.greeting}>{greeting}</h1>
        <p className={styles.sub}>{sub}</p>
      </div>
      <span className={styles.role}><ShieldCheck size={16} aria-hidden="true" />{role}</span>
    </header>
  );
}
