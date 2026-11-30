"use client";

import { usePathname } from "next/navigation";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { BottomNav, type BottomNavItem } from "../BottomNav";
import { MEMBER_SECTIONS, memberPath, type MemberSectionKey } from "./sections";

/** The pages that are built and used daily; the rest stay in the member menu at the top. */
const BOTTOM_KEYS: MemberSectionKey[] = ["dashboard", "profile", "membership", "settings"];

/** Phone and small-tablet bar for the member portal. Reuses the shared BottomNav. */
export function MemberBottomNav({ lang, nav, portal }: { lang: Locale; nav: Dictionary["nav"]; portal: Pick<Dictionary["portal"], "tabs" | "bottomNavLabel"> }) {
  usePathname(); // re-render on navigation so BottomNav's active state stays current
  const items: BottomNavItem[] = MEMBER_SECTIONS.filter((s) => BOTTOM_KEYS.includes(s.key)).map(({ key, slug, Icon }) => {
    const href = memberPath(lang, slug);
    return { key, href, label: portal.tabs[key as keyof typeof portal.tabs], Icon, isActive: (p) => p === href };
  });
  return <BottomNav lang={lang} nav={nav} items={items} label={portal.bottomNavLabel} />;
}
