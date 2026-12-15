import Link from "next/link";
import { CheckCircle2, ChevronRight, type LucideIcon } from "lucide-react";
import { DashboardCard } from "./DashboardSectionHeader";
import { DashboardEmptyState } from "./DashboardEmptyState";
import styles from "./StaffDashboard.module.css";

export type QueueItem = { key: string; Icon: LucideIcon; label: string; count: number; href: string };

/** Work waiting for this person. Only queues the database returned for their permissions are passed in. */
export function DashboardWorkQueue({ title, note, items, clearText, noneText }: { title: string; note: string; items: QueueItem[]; clearText: string; noneText: string }) {
  const total = items.reduce((t, i) => t + i.count, 0);
  return (
    <DashboardCard id="sd-queue" title={title} note={note}>
      {items.length === 0 ? <DashboardEmptyState text={noneText} /> : (
        <>
          <ul className={styles.queue}>
            {items.map(({ key, Icon, label, count, href }) => (
              <li key={key}>
                <Link href={href}>
                  <span className={styles.ico} aria-hidden="true"><Icon size={18} /></span>
                  <span className={styles.label}>{label}</span>
                  <span className={styles.count} data-zero={count === 0}>{count}</span>
                  <ChevronRight size={18} className={styles.chev} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
          {total === 0 && <p className={styles.sub} style={{ marginTop: "var(--space-3)", display: "flex", gap: 8, alignItems: "center" }}><CheckCircle2 size={16} aria-hidden="true" />{clearText}</p>}
        </>
      )}
    </DashboardCard>
  );
}
