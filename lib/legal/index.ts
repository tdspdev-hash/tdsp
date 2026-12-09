import { localizedSlug, type Locale } from "@/lib/i18n/config";

/**
 * Version of the Privacy Policy and Terms that registration records. Raise it (and the date) whenever the meaning of
 * lib/legal/content.ts changes, so a registration can be matched to the text that applied.
 */
export const LEGAL_VERSION = "2026-12-09";

export type LegalKind = "privacy" | "terms";

export const legalPath = (lang: Locale, kind: LegalKind) => `/${lang}/${localizedSlug(kind, lang)}`;

/** "9 December 2026" / "9 Desemba 2026" from the version string. */
export function legalDate(lang: Locale, version = LEGAL_VERSION): string {
  const d = new Date(`${version}T00:00:00Z`);
  return new Intl.DateTimeFormat(lang === "sw" ? "sw-TZ" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(d);
}
