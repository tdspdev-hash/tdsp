import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { DashboardCard } from "./DashboardSectionHeader";
import { DashboardEmptyState } from "./DashboardEmptyState";
import styles from "./StaffDashboard.module.css";

export type QuickAction = { key: string; href: string; Icon: LucideIcon; title: string };

/** Shortcuts to modules this person can use. The list is already filtered by permission. */
export function DashboardQuickActions({ title, actions, emptyText }: { title: string; actions: QuickAction[]; emptyText: string }) {
  return (
    <DashboardCard id="sd-quick" title={title}>
      {actions.length === 0 ? <DashboardEmptyState text={emptyText} /> : (
        <ul className={styles.actions}>
          {actions.map(({ key, href, Icon, title: t }) => (
            <li key={key}><Link href={href}><span className={styles.ico} aria-hidden="true"><Icon size={17} /></span><span>{t}</span></Link></li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}
