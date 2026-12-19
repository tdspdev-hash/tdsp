import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { DashboardCard } from "./DashboardSectionHeader";
import { DashboardEmptyState } from "./DashboardEmptyState";
import styles from "./StaffDashboard.module.css";

export type QuickAction = { key: string; href: string; Icon: LucideIcon; title: string; tone?: "green" | "gold" | "blue" };

/** Shortcuts to modules this person can use. The list is already filtered by permission. */
export function DashboardQuickActions({ title, actions, emptyText, tiles = false }: { title: string; actions: QuickAction[]; emptyText: string; /** Coloured tiles, three across (dashboard design). */ tiles?: boolean }) {
  return (
    <DashboardCard id="sd-quick" title={title}>
      {actions.length === 0 ? <DashboardEmptyState text={emptyText} /> : (
        <ul className={`${styles.actions} ${tiles ? styles.actionTiles : ""}`}>
          {actions.map(({ key, href, Icon, title: t, tone }) => (
            <li key={key}><Link href={href} data-tone={tone}><span className={styles.ico} aria-hidden="true"><Icon size={tiles ? 26 : 17} /></span><span>{t}</span></Link></li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}
