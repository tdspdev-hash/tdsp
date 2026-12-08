import Link from "next/link";
import { Inbox, Info, type LucideIcon } from "lucide-react";
import { Breadcrumb } from "@/components/Breadcrumb";
import { RetryButton } from "@/components/member/notifications/RetryButton";
import styles from "./Staff.module.css";

/** Shared admin page pieces: header with breadcrumb and actions, stat card, empty, notice and error states. */
export function AdminPageHeader({ crumbLabel, home, title, text, actions }: { crumbLabel: string; home: { label: string; href: string }; title: string; text: string; actions?: React.ReactNode }) {
  return (
    <>
      <div className={styles.crumb}><Breadcrumb label={crumbLabel} items={[home, { label: title }]} /></div>
      <div className={styles.headRow}>
        <div className={styles.head}><h1>{title}</h1><p>{text}</p></div>
        {actions && <div className={styles.actions}>{actions}</div>}
      </div>
    </>
  );
}

export function AdminStatCard({ Icon, label, value, note, href }: { Icon: LucideIcon; label: string; value: number | string; note?: string; href?: string }) {
  const body = (
    <>
      <span className={styles.statIcon} aria-hidden="true"><Icon size={24} /></span>
      <span className={styles.statText}><strong>{value}</strong><span>{label}</span>{note && <small>{note}</small>}</span>
    </>
  );
  return href ? <Link href={href} className={styles.stat}>{body}</Link> : <div className={styles.stat}>{body}</div>;
}

export function AdminEmptyState({ title, text, children }: { title: string; text?: string; children?: React.ReactNode }) {
  return <div className={styles.empty}><Inbox size={34} aria-hidden="true" /><strong>{title}</strong>{text && <p>{text}</p>}{children}</div>;
}

/** Says plainly what is missing (a TDSP decision, or a database function) instead of showing made-up content. */
export function AdminNotice({ title, items }: { title: string; items: readonly string[] }) {
  return (
    <aside className={styles.notice}>
      <Info size={22} aria-hidden="true" />
      <div><strong>{title}</strong><ul>{items.map((i) => <li key={i}>{i}</li>)}</ul></div>
    </aside>
  );
}

export function AdminErrorState({ text, retry }: { text: string; retry: string }) {
  return <div className={styles.empty} role="alert"><strong>{text}</strong><RetryButton label={retry} /></div>;
}
