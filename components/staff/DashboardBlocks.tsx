import Link from "next/link";
import { ArrowRight, Star, type LucideIcon } from "lucide-react";
import { Banner } from "@/components/member/dashboard/Banner";
import { SupportCard } from "@/components/member/dashboard/SupportCard";
import styles from "@/components/member/dashboard/Dashboard.module.css";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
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
        <li key={`${href}-${title}`}>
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

/** The member dashboard's closing banner and, on phones, its support card. */
export function DashClosing({ lang, dict }: { lang: Locale; dict: Dictionary["portal"]["dash"] }) {
  return (
    <>
      <Banner id="db-promo" variant="promo" title={dict.promo.title} text={dict.promo.text} image="/mw-hero.jpg" action={{ label: dict.promo.button, href: `/${lang}` }} />
      <SupportCard dict={dict} placement="page" />
    </>
  );
}

/** Two panels side by side on wide screens. */
export function PanelPair({ children }: { children: React.ReactNode }) {
  return <div className={styles.pair}>{children}</div>;
}

/**
 * The title block of every other staff and agent page, plain like the member pages: the page title (the page's h1), its
 * description and, on the right, the page's own buttons.
 */
export function PageBanner({ title, text, actions }: { title: string; text: string; actions?: React.ReactNode }) {
  return (
    <div className={own.pageHead}>
      <div>
        <h1>{title}</h1>
        <p>{text}</p>
      </div>
      {actions && <div className={own.bannerActions}>{actions}</div>}
    </div>
  );
}
