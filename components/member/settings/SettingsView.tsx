"use client";

import { useRef, useState } from "react";
import { Bell, ChevronRight, Globe, Shield, SlidersHorizontal, Trash2, UserRound, type LucideIcon } from "lucide-react";
import { memberPath } from "../sections";
import { AccountCard } from "./AccountCard";
import { SecurityCard } from "./SecurityCard";
import { DeleteCard, LanguageCard, NotificationPrefsCard, PreferencesCard } from "./SideCards";
import styles from "./Settings.module.css";
import type { Profile } from "@/lib/data/profile";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";

type Section = "account" | "security" | "notifications" | "language" | "preferences" | "delete";
const TABS: { key: Exclude<Section, "delete">; Icon: LucideIcon }[] = [
  { key: "account", Icon: UserRound }, { key: "security", Icon: Shield }, { key: "notifications", Icon: Bell }, { key: "language", Icon: Globe }, { key: "preferences", Icon: SlidersHorizontal },
];

type Props = { lang: Locale; userId: string; email: string; profile: Profile; avatarUrl: string | null; contactHref: string; dict: Dictionary };

/**
 * Desktop: tabs scroll to their card, and every card is on the page. Phone: only the chosen card shows, with a row for each
 * other section below it. One set of cards serves both, so each control exists once.
 */
export function SettingsView({ lang, userId, email, profile, avatarUrl, contactHref, dict }: Props) {
  const p = dict.portal.settingsPage;
  const [view, setView] = useState<Section>("account");
  const refs = useRef<Partial<Record<Section, HTMLElement | null>>>({});
  const go = (s: Section) => {
    setView(s);
    requestAnimationFrame(() => refs.current[s]?.scrollIntoView({ block: "start", behavior: "smooth" }));
  };
  const card = (s: Section, cls: string, body: React.ReactNode) => (
    <section ref={(el) => { refs.current[s] = el; }} id={`st-${s}`} className={`${styles.card} ${cls} ${view === s ? styles.active : ""}`} aria-label={p.tabs[s === "delete" ? "account" : s]}>{body}</section>
  );
  const rows: { key: Section; Icon: LucideIcon; title: string; text: string; danger?: boolean }[] = [
    { key: "account", Icon: UserRound, title: p.account.title, text: p.account.intro },
    { key: "security", Icon: Shield, title: p.security.title, text: p.security.intro },
    { key: "notifications", Icon: Bell, title: p.notifications.title, text: p.notifications.intro },
    { key: "language", Icon: Globe, title: p.language.title, text: p.language.intro },
    { key: "preferences", Icon: SlidersHorizontal, title: p.preferences.title, text: p.preferences.intro },
    { key: "delete", Icon: Trash2, title: p.delete.title, text: p.delete.short, danger: true },
  ];

  return (
    <div className={styles.root}>
      <div className={styles.title}><h1>{dict.portal.nav.settings}</h1><p>{p.subtitle}</p></div>
      <ul className={styles.tabs} aria-label={p.tabsLabel}>
        {TABS.map(({ key, Icon }) => (
          <li key={key}>
            <button type="button" aria-pressed={view === key} onClick={() => go(key)}>
              <Icon size={22} aria-hidden="true" />
              <span className={styles.short}>{p.tabs[key]}</span>
              <span className={styles.long}>{key === "account" ? p.tabs.accountLong : p.tabs[key]}</span>
            </button>
          </li>
        ))}
      </ul>

      <div className={styles.layout}>
        {card("account", styles.main, <AccountCard userId={userId} email={email} profile={profile} avatarUrl={avatarUrl} photoHref={memberPath(lang, "profile")} dict={{ join: dict.join, form: dict.form, profile: dict.accountPage.member.profile, s: p.account }} />)}
        <div className={styles.side}>
          {card("security", styles.sideCard, <SecurityCard dict={{ reset: dict.reset, form: dict.form, s: p.security }} />)}
          {card("language", styles.sideCard, <LanguageCard lang={lang} s={p.language} />)}
          {card("notifications", styles.sideCard, <NotificationPrefsCard s={p.notifications} />)}
          {card("preferences", styles.sideCard, <PreferencesCard s={p.preferences} />)}
          {card("delete", `${styles.sideCard} ${styles.deleteCard}`, <DeleteCard s={p.delete} contactHref={contactHref} />)}
        </div>
        <ul className={styles.rows}>
          {rows.filter((r) => r.key !== view).map(({ key, Icon, title, text, danger }) => (
            <li key={key}>
              <button type="button" className={`${styles.row} ${danger ? styles.rowDanger : ""}`} onClick={() => go(key)}>
                <span className={styles.rowIcon} aria-hidden="true"><Icon size={26} /></span>
                <span className={styles.rowText}><strong>{title}</strong><small>{text}</small></span>
                <ChevronRight size={22} aria-hidden="true" /><span className={styles.srOnly}>{p.goTo}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
