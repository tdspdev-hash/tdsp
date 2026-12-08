"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileText, House, LayoutGrid, Sprout, UserRound, type LucideIcon } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { bottomNav, type NavItem } from "@/lib/navigation";
import styles from "./BottomNav.module.css";

const ICONS: Record<string, LucideIcon> = {
  home: House,
  services: LayoutGrid,
  opportunities: Sprout,
  news: FileText,
  account: UserRound,
};

/** An item with its own icon, for bars other than the public one (the member portal). */
export type BottomNavItem = NavItem & {
  Icon: LucideIcon;
  /** Unread/pending count shown as a small gold badge (hidden at 0). */
  badge?: number;
  /** Renders a button instead of a link (the member "More" sheet). `active` then comes from `isActive` as usual. */
  onSelect?: () => void;
  expanded?: boolean;
  controls?: string;
};

/**
 * Fixed five-item bottom navigation for phones and small tablets
 * (hidden from 900px, where the header navigation takes over).
 */
export function BottomNav({
  lang,
  nav,
  items: custom,
  label,
}: {
  lang: Locale;
  nav: Dictionary["nav"];
  /** Replaces the public five items (member portal). */
  items?: BottomNavItem[];
  label?: string;
}) {
  const pathname = usePathname();
  const items: (NavItem & Partial<BottomNavItem>)[] = custom ?? bottomNav(lang, nav);

  return (
    <nav aria-label={label ?? nav.bottomNav} className={styles.nav}>
      <ul className={styles.list}>
        {items.map((item) => {
          const Icon = item.Icon ?? ICONS[item.key];
          const active = item.isActive(pathname);
          const badge = item.badge ?? 0;
          const inner = (
            <>
              <Icon
                size={26}
                strokeWidth={2}
                aria-hidden="true"
                fill={active && item.key === "home" ? "currentColor" : "none"}
              />
              {badge > 0 && <span className={styles.badge} aria-label={String(badge)}>{badge > 99 ? "99+" : badge}</span>}
              <span className={styles.label}>{item.label}</span>
            </>
          );
          return (
            <li key={item.key} className={styles.cell}>
              {item.onSelect ? (
                <button
                  type="button"
                  aria-haspopup="dialog"
                  aria-expanded={item.expanded ?? false}
                  aria-controls={item.controls}
                  onClick={item.onSelect}
                  className={`${styles.item} ${styles.button} ${active ? styles.active : ""}`}
                >
                  {inner}
                </button>
              ) : (
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`${styles.item} ${active ? styles.active : ""}`}
                >
                  {inner}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
