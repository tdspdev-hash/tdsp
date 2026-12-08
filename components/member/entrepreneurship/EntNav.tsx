"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BriefcaseBusiness, ClipboardList, GraduationCap, HandCoins, LayoutGrid, Plus, Store } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { memberPath } from "../sections";
import styles from "./Entrepreneurship.module.css";

const ITEMS = [
  { key: "overview", path: "", Icon: LayoutGrid },
  { key: "register", path: "/register", Icon: Plus },
  { key: "businesses", path: "/businesses", Icon: BriefcaseBusiness },
  { key: "services", path: "/services", Icon: HandCoins },
  { key: "markets", path: "/markets", Icon: Store },
  { key: "training", path: "/training", Icon: GraduationCap },
  { key: "applications", path: "/applications", Icon: ClipboardList },
] as const;

/** The seven sections of the module, as one shared bar above every page (the member sidebar and bottom bar are unchanged). */
export function EntNav({ lang, dict }: { lang: Locale; dict: Dictionary["portal"]["entrepreneurship"] }) {
  const pathname = usePathname();
  const base = memberPath(lang, "entrepreneurship");
  const active = (path: string) => (path === "" ? pathname === base : pathname === `${base}${path}` || pathname.startsWith(`${base}${path}/`));
  return (
    <nav aria-label={dict.menuLabel}>
      <ul className={styles.subnav}>
        {ITEMS.map(({ key, path, Icon }) => (
          <li key={key}>
            <Link href={`${base}${path}`} aria-current={active(path) ? "page" : undefined}><Icon size={18} aria-hidden="true" />{dict.menu[key]}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
