import type { Locale } from "@/lib/i18n/config";

/** Member "Mafunzo" (training) rules shared by server and client code. Holds no data. */
export const TRAINING_STATUSES = ["ongoing", "upcoming", "completed"] as const;
export type TrainingStatus = (typeof TRAINING_STATUSES)[number];
export const TARGET_GROUPS = ["farmers", "livestock", "entrepreneurs", "youth", "women"] as const;
export type TargetGroup = (typeof TARGET_GROUPS)[number];

export type Training = {
  id: string;
  title: string;
  description: string;
  startsOn: string; // YYYY-MM-DD
  endsOn: string;
  area: string;
  region: string;
  group: TargetGroup;
  status: TrainingStatus;
  image: string | null;
};

export type TrainingFilters = { status: TrainingStatus | "all"; region: string; group: TargetGroup | "all"; query: string };

/** Counts come from the records. Attendance is NOT counted: no attendance records exist. */
export const countStats = (rows: readonly Training[]) => ({
  total: rows.length,
  ongoing: rows.filter((t) => t.status === "ongoing").length,
  upcoming: rows.filter((t) => t.status === "upcoming").length,
  completed: rows.filter((t) => t.status === "completed").length,
});

export function filterTraining(rows: readonly Training[], f: TrainingFilters): Training[] {
  const q = f.query.trim().toLowerCase();
  return rows.filter(
    (t) =>
      (f.status === "all" || t.status === f.status) &&
      (f.region === "all" || t.region === f.region) &&
      (f.group === "all" || t.group === f.group) &&
      (!q || [t.title, t.description, t.area, t.region].some((v) => v.toLowerCase().includes(q))),
  );
}

const fmt = (lang: Locale, d: string, withYear: boolean) =>
  new Intl.DateTimeFormat(lang === "sw" ? "sw-TZ" : "en-GB", { day: "2-digit", month: "short", ...(withYear ? { year: "numeric" } : {}), timeZone: "UTC" })
    .format(new Date(`${d}T00:00:00Z`))
    .replace(/\./g, "");

/** "20 Nov – 05 Des 2026" (Kiswahili) or "20 Nov – 05 Dec 2026"; one day shows a single date. */
export function formatRange(lang: Locale, start: string, end: string): string {
  return start === end ? fmt(lang, end, true) : `${fmt(lang, start, false)} – ${fmt(lang, end, true)}`;
}
