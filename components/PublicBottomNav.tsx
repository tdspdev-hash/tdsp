"use client";

import { useState } from "react";
import { Briefcase, Ellipsis, House, Info, Newspaper, UserRound, type LucideIcon } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { bottomNav } from "@/lib/navigation";
import { BottomNav, type BottomNavItem } from "./BottomNav";
import { MoreSheet } from "./member/MoreSheet";
import { PublicMenu } from "./PublicMenu";

const ICONS: Record<string, LucideIcon> = { home: House, about: Info, jobs: Briefcase, news: Newspaper, account: UserRound, more: Ellipsis };

const MENU_ID = "public-menu";

/** The ONE public phone bar, mounted by the shared public layout: five page links, then Zaidi, which opens the menu in place. */
export function PublicBottomNav({ lang, nav }: { lang: Locale; nav: Dictionary["nav"] }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const items: BottomNavItem[] = bottomNav(lang, nav).map((i) => ({
    ...i,
    Icon: ICONS[i.key],
    ...(i.key === "more" ? { onSelect: () => setOpen(true), expanded: open, controls: MENU_ID } : {}),
  }));
  return (
    <>
      <BottomNav lang={lang} nav={nav} items={items} />
      <MoreSheet id={MENU_ID} open={open} onClose={close} title={nav.moreMenu.title} closeLabel={nav.moreMenu.close}>
        <PublicMenu lang={lang} nav={nav} onSelect={close} />
      </MoreSheet>
    </>
  );
}
