import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { Locale } from "@/lib/i18n/config";
import type { Vacancy } from "@/lib/jobs/config";
import { demoJobsEnabled, demoVacancies } from "@/lib/jobs/demo";

/**
 * Ajira data-access boundary, used by the public pages AND the member pages (same published vacancies for every
 * category). Demo mode (NEXT_PUBLIC_DEMO_DATA) shows sample vacancies. Otherwise the published, still-open vacancies come from
 * the database (get_published_vacancies, migration 0033). If that function is not installed or fails, the state is
 * "unavailable" and nothing is shown as a real vacancy.
 */
export type JobsState = { kind: "demo" | "live"; vacancies: Vacancy[] } | { kind: "unavailable" };

type Row = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v : "");
const lines = (v: unknown) => str(v).split("\n").map((x) => x.trim()).filter(Boolean);

/** One database row in the shape the pages already use. Text is chosen by language; the other language is the fallback, never blank. */
export function vacancyFromRow(r: Row, lang: Locale): Vacancy {
  const pick = (k: string) => str(r[`${k}_${lang}`]) || str(r[`${k}_${lang === "sw" ? "en" : "sw"}`]);
  return {
    id: str(r.id), category: r.category as Vacancy["category"], type: r.job_type as Vacancy["type"], level: r.level as Vacancy["level"],
    title: pick("title"), employer: str(r.employer_name), region: str(r.region), employerSlug: "", summary: pick("summary"),
    duties: lines(pick("duties")), requirements: lines(pick("requirements")),
    skills: str(r.skills).split(",").map((x) => x.trim()).filter(Boolean), openings: typeof r.openings === "number" ? r.openings : 1,
    salary: str(r.salary) || null, employerInfo: pick("employer_info"), instructions: pick("instructions"),
    postedAt: str(r.published_at).slice(0, 10), deadline: str(r.closes_on).slice(0, 10), applyUrl: str(r.apply_url) || null,
  };
}

const liveRows = cache(async (): Promise<Row[] | null> => {
  const { data, error } = await (await createClient()).rpc("get_published_vacancies" as never);
  return error || !Array.isArray(data) ? null : (data as Row[]);
});

export async function getJobs(lang: Locale): Promise<JobsState> {
  if (demoJobsEnabled()) return { kind: "demo", vacancies: demoVacancies(lang) };
  const rows = await liveRows();
  return rows ? { kind: "live", vacancies: rows.map((r) => vacancyFromRow(r, lang)) } : { kind: "unavailable" };
}
export async function getJob(lang: Locale, id: string): Promise<Vacancy | null> {
  const state = await getJobs(lang);
  return state.kind === "unavailable" ? null : (state.vacancies.find((v) => v.id === id) ?? null);
}

import { demoEmployers, type Employer } from "@/lib/jobs/employers";
/** Employer profile + its published vacancies. Same demo gate as the vacancies. */
export function getEmployer(lang: Locale, slug: string): { employer: Employer; vacancies: Vacancy[] } | null {
  if (!demoJobsEnabled()) return null;
  const employer = demoEmployers(lang).find((e) => e.slug === slug);
  return employer ? { employer, vacancies: demoVacancies(lang).filter((v) => v.employerSlug === slug) } : null;
}
