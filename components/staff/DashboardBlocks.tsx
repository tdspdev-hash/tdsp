import Link from "next/link";
import { ArrowRight, Leaf, Star, type LucideIcon } from "lucide-react";
import styles from "@/components/member/dashboard/Dashboard.module.css";
import own from "./Staff.module.css";

/**
 * The member dashboard's look for the staff and agent dashboards. These use the member dashboard's own styles
 * (Dashboard.module.css), so the three dashboards stay the same design and nothing is copied.
 */

export type Fact = { Icon: LucideIcon; value: string | number; label: string };

/** Deep green bar with the yellow curve: a badge (title and label) and up to three facts. */
export function SummaryBar({ title, label, ariaLabel, facts, Icon = Star }: { title: string; label: string; ariaLabel: string; facts: Fact[]; Icon?: LucideIcon }) {
  return (
    <section className={styles.summary} aria-label={ariaLabel}>
      <div className={styles.badge}>
        <span className={styles.star} aria-hidden="true"><Icon size={30} fill="currentColor" /></span>
        <div><strong>{title}</strong><small>{label}</small></div>
      </div>
      {facts.length > 0 && (
        <dl className={styles.facts}>
          {facts.map(({ Icon: FactIcon, value, label: factLabel }) => (
            <div key={factLabel}>
              <FactIcon size={22} aria-hidden="true" />
              <dd data-keep="">{value}</dd>
              <dt>{factLabel}</dt>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

export type Tile = { href: string; Icon: LucideIcon; title: string; text?: string };

/** Round-icon action tiles, as on the member dashboard. */
export function ActionTiles({ tiles, five = false }: { tiles: Tile[]; five?: boolean }) {
  return (
    <ul className={`${styles.actions} ${five ? own.fiveTiles : ""}`}>
      {tiles.map(({ href, Icon, title, text }) => (
        <li key={href}>
          <Link href={href}>
            <span className={styles.icon} aria-hidden="true"><Icon size={20} /></span>
            <span className={styles.actionText}><strong>{title}</strong>{text && <small>{text}</small>}</span>
            <ArrowRight size={18} aria-hidden="true" className={styles.arrow} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** A white card with a green title and an optional "view all" link, like My Services and Recent Notifications. */
export function Panel({ id, title, href, linkLabel, children }: { id: string; title: string; href?: string; linkLabel?: string; children: React.ReactNode }) {
  return (
    <section className={styles.card} aria-labelledby={id}>
      <div className={styles.cardHead}>
        <h2 id={id}>{title}</h2>
        {href && linkLabel && <Link href={href}>{linkLabel} <ArrowRight size={16} aria-hidden="true" /></Link>}
      </div>
      {children}
    </section>
  );
}

/** The page frame: the member dashboard's grid, and a screen-reader h1. */
export function DashFrame({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className={styles.dash}>
      <h1 className={styles.srOnly}>{title}</h1>
      {children}
    </div>
  );
}

/** Two panels side by side on wide screens. */
export function PanelPair({ children }: { children: React.ReactNode }) {
  return <div className={styles.pair}>{children}</div>;
}

/**
 * The title block of every other staff page: the dashboard's greeting banner (soft green, leaves) holding the page
 * title (the page's h1), its description and, on the right, the page's own buttons.
 */
export function PageBanner({ title, text, actions }: { title: string; text: string; actions?: React.ReactNode }) {
  return (
    <section className={`${styles.welcome} ${own.banner}`}>
      <div className={styles.welcomeText}>
        <h1 className={styles.greeting}>{title}</h1>
        <p className={styles.welcomeSub}>{text}</p>
      </div>
      {actions && <div className={own.bannerActions}>{actions}</div>}
      <Leaf className={styles.leafA} size={120} strokeWidth={1} aria-hidden="true" />
      <Leaf className={styles.leafB} size={96} strokeWidth={1} aria-hidden="true" />
    </section>
  );
}
