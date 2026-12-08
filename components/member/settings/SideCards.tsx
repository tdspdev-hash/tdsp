"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Bell, Check, Globe, GraduationCap, Megaphone, SlidersHorizontal, Trash2 } from "lucide-react";
import { saveLanguage } from "@/components/LanguageSwitcher";
import { locales, swapLocale, type Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import styles from "./Settings.module.css";

type S = Dictionary["portal"]["settingsPage"];

/** English | Kiswahili. Uses the site's own language mechanism (the URL plus the same cookie), so every portal page follows. */
export function LanguageCard({ lang, s }: { lang: Locale; s: S["language"] }) {
  const pathname = usePathname();
  const label: Record<Locale, [string, string]> = { sw: [s.sw, s.swNote], en: [s.en, s.enNote] };
  return (
    <>
      <header className={styles.sideHead}><span className={styles.headIcon} aria-hidden="true"><Globe size={24} /></span><div><h2>{s.title}</h2><p>{s.intro}</p></div></header>
      <div className={styles.langs} role="group" aria-label={s.title}>
        {locales.map((code) => (
          <Link key={code} href={swapLocale(pathname, code)} hrefLang={code} lang={code} aria-current={code === lang ? "true" : undefined} className={styles.lang} onClick={() => saveLanguage(code)}>
            <span className={styles.radio} aria-hidden="true">{code === lang && <Check size={16} />}</span>
            <span><strong>{label[code][0]}</strong><small>{label[code][1]}</small></span>
          </Link>
        ))}
      </div>
    </>
  );
}

/** No preferences table exists, so the switches are shown OFF and locked, and nothing claims to be saved. */
export function NotificationPrefsCard({ s }: { s: S["notifications"] }) {
  const rows = [
    { key: "membership", Icon: Bell, t: s.membership, n: s.membershipNote },
    { key: "training", Icon: GraduationCap, t: s.training, n: s.trainingNote },
    { key: "projects", Icon: Megaphone, t: s.projects, n: s.projectsNote },
  ] as const;
  return (
    <>
      <header className={styles.sideHead}><span className={styles.headIcon} aria-hidden="true"><Bell size={24} /></span><div><h2>{s.title}</h2><p>{s.intro}</p></div></header>
      <ul className={styles.prefs}>
        {rows.map(({ key, Icon, t, n }) => (
          <li key={key}>
            <Icon size={22} aria-hidden="true" />
            <span><strong id={`pref-${key}`}>{t}</strong><small>{n}</small></span>
            <button type="button" role="switch" aria-checked="false" aria-disabled="true" aria-labelledby={`pref-${key}`} className={styles.switch} tabIndex={-1} />
          </li>
        ))}
      </ul>
      <p role="note" className={styles.note}>{s.unavailable}</p>
    </>
  );
}

export function PreferencesCard({ s }: { s: S["preferences"] }) {
  return (
    <>
      <header className={styles.sideHead}><span className={styles.headIcon} aria-hidden="true"><SlidersHorizontal size={24} /></span><div><h2>{s.title}</h2><p>{s.intro}</p></div></header>
      <p role="note" className={styles.note}>{s.none}</p>
    </>
  );
}

/** Deliberately does nothing irreversible: no deletion workflow has been approved. */
export function DeleteCard({ s, contactHref }: { s: S["delete"]; contactHref: string }) {
  const [shown, setShown] = useState(false);
  return (
    <>
      <header className={styles.sideHead}>
        <span className={`${styles.headIcon} ${styles.danger}`} aria-hidden="true"><Trash2 size={24} /></span>
        <div><h2 className={styles.dangerText}>{s.title}</h2><p>{s.intro}</p></div>
        <button type="button" className={styles.btnDanger} aria-describedby={shown ? "st-delete-note" : undefined} onClick={() => setShown(true)}><Trash2 size={16} aria-hidden="true" />{s.button}</button>
      </header>
      {shown && <p id="st-delete-note" role="status" className={styles.note}>{s.unavailable} <Link href={contactHref} className={styles.noteLink}>{s.contact}</Link></p>}
    </>
  );
}
