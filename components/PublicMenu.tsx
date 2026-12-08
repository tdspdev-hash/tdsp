"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { accountPath, desktopMenu, pageHref } from "@/lib/navigation";
import { useSignedIn } from "./useSignedIn";
import styles from "./PublicMenu.module.css";

type Entry = { key: string; label: string; href: string };

/** The phone menu behind "Zaidi": the desktop header's links and dropdowns, plus the account pages. */
export function PublicMenu({ lang, nav, onSelect }: { lang: Locale; nav: Dictionary["nav"]; onSelect: () => void }) {
  const pathname = usePathname();
  const signedIn = useSignedIn();
  const account: Entry[] = signedIn
    ? [{ key: "account", label: nav.myAccount, href: accountPath(lang) }]
    : [
        ...(["account", "login", "join"] as const).map((k) => ({ key: k, label: nav.pages[k].l, href: pageHref(lang, k) })),
        { key: "forgot", label: nav.moreMenu.forgot, href: `/${lang}/forgot-password` },
      ];
  const rows: (Entry | { key: string; label: string; items: Entry[] })[] = [
    ...desktopMenu(lang, nav).map((n) =>
      n.type === "link"
        ? n
        : // Ajira has its own row, so it is not repeated inside the services dropdown.
          { key: n.key, label: n.label, items: [...n.groups.flatMap((g) => g.items).filter((i) => i.key !== "jobs")] },
    ),
    { key: "account", label: nav.tabs.account, items: account },
  ];
  const current = (href: string) => (pathname === href ? "page" : undefined);

  return (
    <ul className={styles.menu}>
      {rows.map((row) => (
        <li key={row.key}>
          {"items" in row ? (
            <details open={row.items.some((i) => pathname === i.href)}>
              <summary>
                {row.label}
                <ChevronDown size={20} aria-hidden="true" />
              </summary>
              <ul>
                {row.items.map((i) => (
                  <li key={i.key}>
                    <Link href={i.href} aria-current={current(i.href)} onClick={onSelect}>{i.label}</Link>
                  </li>
                ))}
              </ul>
            </details>
          ) : (
            <Link href={row.href} aria-current={current(row.href)} onClick={onSelect}>{row.label}</Link>
          )}
        </li>
      ))}
    </ul>
  );
}
