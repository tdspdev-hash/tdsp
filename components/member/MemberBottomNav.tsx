"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { Ellipsis } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { BottomNav, type BottomNavItem } from "../BottomNav";
import { MoreSheet } from "./MoreSheet";
import { MEMBER_SECTIONS, memberPath, type MemberSectionKey } from "./sections";

/** Five items: the daily pages, then "More" for the other member pages. Both lists come from MEMBER_SECTIONS. */
export const MAIN_KEYS: MemberSectionKey[] = ["dashboard", "profile", "membership", "notifications"];
const SHEET_ID = "member-more-sheet";

export const isOn = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/** Phone and small-tablet bar for the member portal (hidden from 900px, where the sidebar takes over). */
export function MemberBottomNav({ lang, nav, portal, unread = 0 }: { lang: Locale; nav: Dictionary["nav"]; portal: Pick<Dictionary["portal"], "tabs" | "bottomNavLabel" | "nav" | "more">; unread?: number }) {
  usePathname(); // re-render on navigation so the active state stays current
  const [open, setOpen] = useState(false);
  const hrefOf = (slug: string) => memberPath(lang, slug);

  const main: BottomNavItem[] = MEMBER_SECTIONS.filter((s) => MAIN_KEYS.includes(s.key)).map(({ key, slug, Icon }) => {
    const href = hrefOf(slug);
    const label = key === "notifications" ? portal.nav.notifications : portal.tabs[key as "dashboard" | "profile" | "membership"];
    return { key, href, label, Icon, badge: key === "notifications" ? unread : 0, isActive: (p) => isOn(p, href) };
  });
  const rest = MEMBER_SECTIONS.filter((s) => !MAIN_KEYS.includes(s.key)).map(({ key, slug, Icon }) => ({ key, href: hrefOf(slug), label: portal.nav[key], Icon }));

  const more: BottomNavItem = {
    key: "more",
    href: "#",
    label: portal.more.label,
    Icon: Ellipsis,
    isActive: (p) => rest.some((r) => isOn(p, r.href)),
    onSelect: () => setOpen(true),
    expanded: open,
    controls: SHEET_ID,
  };

  return (
    <>
      <BottomNav lang={lang} nav={nav} items={[...main, more]} label={portal.bottomNavLabel} />
      <MoreSheet id={SHEET_ID} open={open} onClose={() => setOpen(false)} items={rest} title={portal.more.title} closeLabel={portal.more.close} />
    </>
  );
}
