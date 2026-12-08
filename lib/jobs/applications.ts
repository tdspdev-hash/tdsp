import "server-only";
import { demoJobsEnabled, demoVacancies } from "./demo";
import type { Locale } from "@/lib/i18n/config";
import type { ApplicationStatus, JobApplication } from "./config";

/**
 * DEMONSTRATION applications for the "Maombi Yangu" layout. Fictional: they point at demo vacancies only, belong to
 * no real member and were sent to no employer. A Supabase `job_applications` table would return the same shape.
 */

const SEED: [jobId: string, status: ApplicationStatus, appliedAt: string, updatedAt: string][] = [
  ["afisa-ugani-kilimo", "review", "2026-12-02", "2026-12-03"],
  ["msaidizi-wa-mifugo", "pending", "2026-12-01", "2026-12-01"],
  ["fundi-tehama-msaada", "shortlisted", "2026-11-26", "2026-12-02"],
  ["mkufunzi-ujasiriamali", "unsuccessful", "2026-11-22", "2026-11-30"],
];

export function getDemoApplications(lang: Locale): JobApplication[] | null {
  if (!demoJobsEnabled()) return null;
  const jobs = demoVacancies(lang);
  return SEED.flatMap(([jobId, status, appliedAt, updatedAt], i) => {
    const job = jobs.find((j) => j.id === jobId);
    return job ? [{ id: `app-${i + 1}`, job, status, appliedAt, updatedAt }] : [];
  });
}
