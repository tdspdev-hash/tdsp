import type { Locale } from "@/lib/i18n/config";

/** "02 Des 2026" (Kiswahili) or "02 Dec 2026" (English), in Tanzania time. */
export const shortDate = (lang: Locale, iso: string) =>
  new Intl.DateTimeFormat(lang === "sw" ? "sw-TZ" : "en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Africa/Dar_es_Salaam" })
    .format(new Date(iso))
    .replace(/\./g, "");
