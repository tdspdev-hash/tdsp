import { localizedSlug, type Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";

export type NavItem = {
  key: string;
  href: string;
  label: string;
  isActive: (pathname: string) => boolean;
};

/** Canonical address of the contact page: /sw/mawasiliano, /en/contact. */
export const contactPath = (lang: Locale) => `/${lang}/${localizedSlug("contact", lang)}`;

/** The ONE combined Habari & Fursa page; the Fursa section is its #fursa anchor. */
export const newsPath = (lang: Locale) => `/${lang}/${localizedSlug("news", lang)}`;

/** Account landing page (Akaunti): the entry to login, join and password reset. */
export const accountPath = (lang: Locale) => `/${lang}/${localizedSlug("account", lang)}`;

const is = (pathname: string, href: string) => pathname === href;
const under = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

/** Address of the public More (Zaidi) page: /sw/zaidi, /en/more. */
export const morePath = (lang: Locale) => `/${lang}/${localizedSlug("more", lang)}`;
/** Address of the public Ajira (jobs) page: /sw/ajira, /en/jobs. */
export const employersPath = (lang: Locale) => `/${lang}/${localizedSlug("employers", lang)}`;
export const jobsPath = (lang: Locale) => `/${lang}/${localizedSlug("jobs", lang)}`;

/**
 * SINGLE SOURCE OF TRUTH for the public sections. Desktop menus, the mobile More page and the bottom bar all read
 * from here (labels and descriptions come from dict.nav.pages). Only routes that exist are listed.
 */
export type PageKey = "home" | "about" | "membership" | "valueChain" | "projects" | "financial" | "markets" | "training" | "providers" | "jobs" | "documents" | "contact" | "news" | "newsOnly" | "fursa" | "account" | "login" | "join";
export function pageHref(lang: Locale, key: PageKey): string {
  const base = `/${lang}`;
  const slug = (k: Parameters<typeof localizedSlug>[0]) => `${base}/${localizedSlug(k, lang)}`;
  switch (key) {
    case "home": return base;
    case "about": return `${base}/about`;
    case "membership": return slug("membership");
    case "valueChain": return `${base}/farmers-value-chain`;
    case "projects": return slug("projects");
    case "financial": return `${base}/financial-linkage`;
    case "markets": return slug("markets");
    case "training": return slug("training");
    case "providers": return slug("providers");
    case "jobs": return jobsPath(lang);
    case "documents": return slug("documents");
    case "contact": return contactPath(lang);
    case "news": case "newsOnly": return newsPath(lang);
    case "fursa": return `${newsPath(lang)}#fursa`;
    case "account": return accountPath(lang);
    case "login": return `${base}/login`;
    case "join": return `${base}/join`;
  }
}

/** Groups on the mobile More page, in order. */
export const MORE_GROUPS = [
  { key: "gOrg", pages: ["membership", "about"] },
  { key: "gServices", pages: ["valueChain", "projects", "financial", "markets", "training", "providers"] },
  { key: "gResources", pages: ["documents", "contact", "news"] },
  { key: "gAccount", pages: ["account", "login", "join"] },
] as const satisfies readonly { key: string; pages: readonly PageKey[] }[];

export type MenuNode =
  | { type: "link"; key: string; label: string; href: string; isActive: (p: string) => boolean }
  | { type: "menu"; key: string; label: string; mega?: boolean; groups: { title?: string; items: { key: PageKey; label: string; desc: string; href: string }[] }[]; footer?: { label: string; href: string }; isActive: (p: string) => boolean };

/** Desktop header navigation (shown from 900px up): links, a dropdown and a mega menu. */
export function desktopMenu(lang: Locale, nav: Dictionary["nav"]): MenuNode[] {
  const item = (key: PageKey) => ({ key, label: nav.pages[key].l, desc: nav.pages[key].d, href: pageHref(lang, key) });
  const link = (key: PageKey, label = nav.pages[key].l, active?: (p: string) => boolean): MenuNode => ({ type: "link", key, label, href: pageHref(lang, key), isActive: active ?? ((p) => under(p, pageHref(lang, key))) });
  const anyUnder = (keys: PageKey[]) => (p: string) => keys.some((k) => under(p, pageHref(lang, k).split("#")[0]));
  return [
    link("home", nav.welcome, (p) => is(p, pageHref(lang, "home"))),
    link("about", nav.about),
    { type: "menu", key: "services", label: nav.menu.services, mega: true, isActive: anyUnder(["valueChain", "financial", "markets", "training", "providers"]),
      groups: [{ title: nav.menu.economy, items: (["valueChain", "financial", "markets"] as PageKey[]).map(item) }, { title: nav.menu.opportunity, items: (["training", "providers", "jobs"] as PageKey[]).map(item) }] },
    { type: "menu", key: "resources", label: nav.menu.resources, isActive: anyUnder(["projects", "documents"]), groups: [{ items: (["projects", "documents"] as PageKey[]).map(item) }] },
    link("membership", nav.pages.membership.l),
    link("jobs", nav.tabs.jobs),
    { type: "menu", key: "news", label: nav.menu.news, isActive: (p) => under(p, newsPath(lang)), groups: [{ items: (["newsOnly", "fursa"] as PageKey[]).map(item) }] },
    link("contact"),
  ];
}

/** Mobile bottom navigation: six items (the last, Zaidi, opens the menu; the href is only used to mark it active). */
export function bottomNav(lang: Locale, nav: Dictionary["nav"]): NavItem[] {
  const base = `/${lang}`;
  return [
    { key: "home", href: base, label: nav.tabs.home, isActive: (p) => is(p, base) },
    { key: "about", href: pageHref(lang, "about"), label: nav.tabs.about, isActive: (p) => under(p, pageHref(lang, "about")) },
    { key: "jobs", href: jobsPath(lang), label: nav.tabs.jobs, isActive: (p) => under(p, jobsPath(lang)) || under(p, employersPath(lang)) },
    { key: "news", href: newsPath(lang), label: nav.tabs.news, isActive: (p) => under(p, newsPath(lang)) },
    { key: "account", href: accountPath(lang), label: nav.tabs.account, isActive: (p) => [accountPath(lang), `${base}/login`, `${base}/join`, `${base}/forgot-password`, `${base}/member`].some((h) => under(p, h)) },
    // More: its own page, plus the pages that have no tab of their own.
    { key: "more", href: morePath(lang), label: nav.tabs.more, isActive: (p) => under(p, morePath(lang)) || (["membership", "projects", "documents", "contact", "valueChain", "financial", "markets", "training", "providers"] as PageKey[]).some((k) => under(p, pageHref(lang, k))) },
  ];
}
