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
export type BottomNavItem = NavItem & { Icon: LucideIcon };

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
  const items: (NavItem & { Icon?: LucideIcon })[] = custom ?? bottomNav(lang, nav);

  return (
    <nav aria-label={label ?? nav.bottomNav} className={styles.nav}>
      <ul className={styles.list} style={custom ? { gridTemplateColumns: `repeat(${custom.length}, 1fr)` } : undefined}>
        {items.map((item) => {
          const Icon = item.Icon ?? ICONS[item.key];
          const active = item.isActive(pathname);
          return (
            <li key={item.key} className={styles.cell}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`${styles.item} ${active ? styles.active : ""}`}
              >
                <Icon
                  size={26}
                  strokeWidth={2}
                  aria-hidden="true"
                  fill={active && item.key === "home" ? "currentColor" : "none"}
                />
                <span className={styles.label}>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
