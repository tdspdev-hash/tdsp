import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import styles from "./StaffDashboard.module.css";

export type Stat = { key: string; Icon: LucideIcon; label: string; value: string | number; note?: string; href?: string };

/** One figure: small label with icon, the number, an optional note. A link when the module exists. Only real figures go here. */
export function DashboardStatCard({ Icon, label, value, note, href }: Omit<Stat, "key">) {
  const body = (
    <>
      <span className={styles.top}><Icon size={16} aria-hidden="true" />{label}</span>
      <strong>{value}</strong>
      {note && <small>{note}</small>}
    </>
  );
  return href ? <Link href={href} className={styles.stat}>{body}</Link> : <div className={styles.stat}>{body}</div>;
}

/** A responsive grid of stat cards. */
export function DashboardStats({ stats, label, money = false }: { stats: Stat[]; label: string; money?: boolean }) {
  return <ul className={`${styles.stats} ${money ? styles.money : ""}`} aria-label={label}>{stats.map(({ key, ...s }) => <li key={key}><DashboardStatCard {...s} /></li>)}</ul>;
}
