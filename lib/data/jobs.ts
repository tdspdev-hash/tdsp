import "server-only";
import type { Locale } from "@/lib/i18n/config";
import type { Vacancy } from "@/lib/jobs/config";
import { demoJobsEnabled, demoVacancies } from "@/lib/jobs/demo";

/**
 * Ajira data-access boundary, used by the public pages AND the member pages (same published vacancies for every
 * category). No vacancies table or publishing workflow exists yet, so live mode is "unavailable" (nothing is shown as
 * a real vacancy). A Supabase provider would return published vacancies here with the same Vacancy type.
 */
export type JobsState = { kind: "demo"; vacancies: Vacancy[] } | { kind: "unavailable" };

export function getJobs(lang: Locale): JobsState {
  return demoJobsEnabled() ? { kind: "demo", vacancies: demoVacancies(lang) } : { kind: "unavailable" };
}
export function getJob(lang: Locale, id: string): Vacancy | null {
  return demoJobsEnabled() ? (demoVacancies(lang).find((v) => v.id === id) ?? null) : null;
}

import { demoEmployers, type Employer } from "@/lib/jobs/employers";
/** Employer profile + its published vacancies. Same demo gate as the vacancies. */
export function getEmployer(lang: Locale, slug: string): { employer: Employer; vacancies: Vacancy[] } | null {
  if (!demoJobsEnabled()) return null;
  const employer = demoEmployers(lang).find((e) => e.slug === slug);
  return employer ? { employer, vacancies: demoVacancies(lang).filter((v) => v.employerSlug === slug) } : null;
}
