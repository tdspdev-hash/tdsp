"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Ellipsis, LogOut, Users } from "lucide-react";
import { signOutMember } from "@/lib/auth/client";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { STAFF_SECTIONS } from "@/lib/staff/config";
import { BottomNav, type BottomNavItem } from "../BottomNav";
import { MoreSheet } from "../member/MoreSheet";
import sheet from "../member/MoreSheet.module.css";

/** The daily pages, in order. Only the ones this person may use (the layout already filtered `items`) appear; everything else goes under More. */
const MAIN_KEYS = ["dashboard", "membership", "projects", "funding"] as const;
const SHEET_ID = "staff-more-sheet";
const isOn = (p: string, href: string) => p === href || p.startsWith(`${href}/`);

type Item = { key: string; href: string; label: string };
type Props = { lang: Locale; nav: Dictionary["nav"]; items: Item[]; label: string; shortProjects: string; more: { label: string; title: string; close: string }; logoutLabel: string };

/** Phone and small-tablet bar for the staff area (hidden from 900px, where the sidebar takes over). Same shared BottomNav and More sheet as the member portal. */
export function StaffBottomNav({ lang, nav, items, label, shortProjects, more: m, logoutLabel }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const iconOf = (key: string) => (key === "membership" ? Users : STAFF_SECTIONS.find((s) => s.key === key)!.Icon);

  const main: BottomNavItem[] = MAIN_KEYS.flatMap((k) => items.filter((i) => i.key === k)).map((i) => ({
    key: i.key, href: i.href, label: i.key === "projects" ? shortProjects : i.label, Icon: iconOf(i.key), isActive: (p: string) => (i.key === "dashboard" ? p === i.href : isOn(p, i.href)),
  }));
  const rest = items.filter((i) => !MAIN_KEYS.some((k) => k === i.key));
  const moreItem: BottomNavItem = { key: "more", href: "#", label: m.label, Icon: Ellipsis, isActive: (p) => rest.some((r) => isOn(p, r.href)), onSelect: () => setOpen(true), expanded: open, controls: SHEET_ID };

  return (
    <>
      <BottomNav lang={lang} nav={nav} items={[...main, moreItem]} label={label} />
      <MoreSheet id={SHEET_ID} open={open} onClose={() => setOpen(false)} title={m.title} closeLabel={m.close}>
        <ul className={sheet.list}>
          {rest.map(({ key, href, label: text }) => {
            const Icon = iconOf(key);
            const active = isOn(pathname, href);
            return <li key={key}><Link href={href} aria-current={active ? "page" : undefined} className={active ? sheet.active : undefined} onClick={() => setOpen(false)}><Icon size={22} aria-hidden="true" /><span>{text}</span></Link></li>;
          })}
          <li><button type="button" className={sheet.rowButton} onClick={async () => { setOpen(false); await signOutMember(); router.refresh(); }}><LogOut size={22} aria-hidden="true" /><span>{logoutLabel}</span></button></li>
        </ul>
      </MoreSheet>
    </>
  );
}
