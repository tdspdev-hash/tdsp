"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { Ellipsis, UserPlus } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { STAFF_SECTIONS } from "@/lib/staff/config";
import { BottomNav, type BottomNavItem } from "../BottomNav";
import { MAIN_KEYS } from "../member/MemberBottomNav";
import { MoreSheet } from "../member/MoreSheet";
import { MEMBER_SECTIONS } from "../member/sections";

const SHEET_ID = "agent-more-sheet";
const ICONS = [...STAFF_SECTIONS, ...MEMBER_SECTIONS, { key: "register", Icon: UserPlus }];

type Props = { lang: Locale; nav: Dictionary["nav"]; items: { key: string; href: string; label: string }[]; label: string; more: { label: string; title: string; close: string }; /** The member bar's short labels, for the view of one person. */ tabs: Dictionary["portal"]["tabs"] };

/** Phone bar for the agent area: the same shared BottomNav as the member portal. A person's view has the member bar's own four items and short labels; the rest go under More. */
export function AgentBottomNav({ lang, nav, items, label, more: m, tabs }: Props) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const withIcons = items.map((i) => ({ ...i, Icon: ICONS.find((x) => x.key === i.key)!.Icon }));
  const isOn = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const person = withIcons.length > 5;
  const first = person ? withIcons.filter((i) => (MAIN_KEYS as string[]).includes(i.key)) : withIcons;
  const rest = withIcons.filter((i) => !first.includes(i));
  const main: BottomNavItem[] = first.map((i) => ({ ...i, label: person && i.key !== "notifications" ? tabs[i.key as keyof typeof tabs] : i.label, isActive: () => isOn(i.href) }));
  if (rest.length) main.push({ key: "more", href: "#", label: m.label, Icon: Ellipsis, isActive: () => rest.some((r) => isOn(r.href)), onSelect: () => setOpen(true), expanded: open, controls: SHEET_ID });
  return (
    <>
      <BottomNav lang={lang} nav={nav} items={main} label={label} />
      {rest.length > 0 && <MoreSheet id={SHEET_ID} open={open} onClose={() => setOpen(false)} items={rest} title={m.title} closeLabel={m.close} />}
    </>
  );
}
