/** Whole Tanzanian shillings with thousands separators, the same in both languages ("TSh 3,000,000"). */
export const formatTzs = (n: number, currency = "TSh") => `${currency} ${Math.round(n).toLocaleString("en-US")}`;

/** A date-only value (YYYY-MM-DD) shown as "30 March 2027" / "30 Machi 2027", independent of the visitor's time zone. */
export function formatDay(day: string, lang: "sw" | "en"): string {
  const d = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return day;
  return new Intl.DateTimeFormat(lang === "sw" ? "sw-TZ" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(d);
}
