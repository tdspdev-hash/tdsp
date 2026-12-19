import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import styles from "./StaffDashboard.module.css";

export type Stat = { key: string; Icon: LucideIcon; label: string; value: string | number; note?: string; href?: string; /** Colour tile behind the icon (dashboard design). Without it the card keeps its small inline icon. */ tone?: "green" | "gold" | "blue" | "grey" | "red" };

/** One figure: small label with icon, the number, an optional note. A link when the module exists. Only real figures go here. */
export function DashboardStatCard({ Icon, label, value, note, href, tone }: Omit<Stat, "key">) {
  const body = tone ? (
    <>
      <span className={styles.tile} data-tone={tone}><Icon size={26} aria-hidden="true" /></span>
      <span className={styles.tileText}><strong>{value}</strong><span>{label}</span>{note && <small>{note}</small>}</span>
    </>
  ) : (
    <>
      <span className={styles.top}><Icon size={16} aria-hidden="true" />{label}</span>
      <strong>{value}</strong>
      {note && <small>{note}</small>}
    </>
  );
  const cls = `${styles.stat} ${tone ? styles.statTile : ""}`;
  return href ? <Link href={href} className={cls}>{body}</Link> : <div className={cls}>{body}</div>;
}

/** A responsive grid of stat cards. */
export function DashboardStats({ stats, label, money = false, five = false }: { stats: Stat[]; label: string; money?: boolean; /** Exactly five cards: 3 + 2 on a phone, one row from 640px. */ five?: boolean }) {
  return <ul className={`${styles.stats} ${money ? styles.money : ""} ${five ? styles.five : ""}`} aria-label={label}>{stats.map(({ key, ...s }) => <li key={key}><DashboardStatCard {...s} /></li>)}</ul>;
}
