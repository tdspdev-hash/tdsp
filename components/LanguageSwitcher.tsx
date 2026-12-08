"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LOCALE_COOKIE,
  LOCALE_COOKIE_MAX_AGE,
  locales,
  swapLocale,
  type Locale,
} from "@/lib/i18n/config";
import styles from "./LanguageSwitcher.module.css";

const LABEL: Record<Locale, string> = { sw: "Kiswahili", en: "English" };
/** Used by the compact switch on narrow screens, where the full words crowd out the logo. */
const SHORT: Record<Locale, string> = { sw: "SW", en: "EN" };

/** Remember the visitor's explicit language choice. */
export function saveLanguage(code: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${code}; path=/; max-age=${LOCALE_COOKIE_MAX_AGE}; samesite=lax`;
}

/**
 * English | Kiswahili switcher. "strip" is the white pill used on the dark
 * desktop contact strip; "compact" is the small outlined pill in the app bar: "SW | EN" below 900px, full words
 * above. Each choice keeps a 44px touch area and its full name for screen readers. No flags: a flag is a country,
 * not a language.
 */
export function LanguageSwitcher({
  lang,
  label,
  variant,
  className = "",
}: {
  lang: Locale;
  label: string;
  variant: "strip" | "compact";
  className?: string;
}) {
  const pathname = usePathname();
  return (
    <div
      className={`${styles.group} ${variant === "strip" ? styles.strip : styles.compact} ${className}`}
      role="group"
      aria-label={label}
    >
      {locales.map((code) => (
        <Link
          key={code}
          href={swapLocale(pathname, code)}
          hrefLang={code}
          lang={code}
          aria-current={code === lang ? "true" : undefined}
          onClick={() => saveLanguage(code)}
          className={`${styles.link} ${code === lang ? styles.active : ""}`}
          aria-label={LABEL[code]}
          title={LABEL[code]}
        >
          {variant === "strip" ? (
            LABEL[code]
          ) : (
            <span className={styles.face} aria-hidden="true">
              <span className={styles.full}>{LABEL[code]}</span>
              <span className={styles.short}>{SHORT[code]}</span>
            </span>
          )}
        </Link>
      ))}
    </div>
  );
}
