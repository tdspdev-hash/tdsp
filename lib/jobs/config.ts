/** Ajira (jobs) rules shared by server and client code. Holds no data. Open to every member category and to the public. */
export const JOB_CATEGORIES = ["agribusiness", "livestock", "fisheries", "processing", "sales", "admin", "ict", "engineering", "education", "community"] as const;
export type JobCategory = (typeof JOB_CATEGORIES)[number];
export const JOB_TYPES = ["fulltime", "parttime", "contract", "temporary", "internship", "volunteer"] as const;
export type JobType = (typeof JOB_TYPES)[number];
export const JOB_LEVELS = ["entry", "junior", "mid", "senior"] as const;
export type JobLevel = (typeof JOB_LEVELS)[number];
export const DATE_RANGES = ["any", "7", "14", "30"] as const;
export type DateRange = (typeof DATE_RANGES)[number];
export const SORTS = ["recent", "deadline", "title"] as const;
export type JobSort = (typeof SORTS)[number];

export type Vacancy = {
  id: string;
  category: JobCategory;
  type: JobType;
  title: string;
  /** A description of the employer type. Never a real company name in demo data. */
  employer: string;
  region: string;
  /** Slug of the employer record (lib/jobs/employers.ts). */
  employerSlug: string;
  summary: string;
  duties: string[];
  requirements: string[];
  skills: string[];
  level: JobLevel;
  openings: number;
  /** Disclosed salary text, or null (never guessed). */
  salary: string | null;
  employerInfo: string;
  instructions: string;
  /** ISO dates (YYYY-MM-DD). */
  postedAt: string;
  deadline: string;
  /** Verified external application link. null until TDSP has verified the vacancy (never a guessed URL). */
  applyUrl: string | null;
};

export type JobFilters = { category: JobCategory | "all"; types: JobType[]; levels: JobLevel[]; region: string; query: string; range: DateRange; sort: JobSort; today: string };

const DAY = 86_400_000;
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
/** "New" = posted in the last 14 days. */
export const isNew = (v: Vacancy, today: string) => daysBetween(v.postedAt, today) <= 14;

export function filterVacancies(rows: readonly Vacancy[], f: JobFilters, label: (v: Vacancy) => string, typeLabel: (v: Vacancy) => string = () => ""): Vacancy[] {
  const q = f.query.trim().toLowerCase();
  const out = rows.filter(
    (v) =>
      (f.category === "all" || v.category === f.category) &&
      (f.types.length === 0 || f.types.includes(v.type)) &&
      (f.levels.length === 0 || f.levels.includes(v.level)) &&
      (f.region === "all" || v.region === f.region) &&
      (f.range === "any" || daysBetween(v.postedAt, f.today) <= Number(f.range)) &&
      (!q || [v.title, v.employer, v.region, v.summary, label(v), typeLabel(v), ...v.skills].some((t) => t.toLowerCase().includes(q))),
  );
  return out.sort((a, b) => (f.sort === "title" ? a.title.localeCompare(b.title) : f.sort === "deadline" ? a.deadline.localeCompare(b.deadline) : b.postedAt.localeCompare(a.postedAt)));
}

export const countByCategory = (rows: readonly Vacancy[], c: JobCategory | "all") => (c === "all" ? rows.length : rows.filter((v) => v.category === c).length);

export const APPLICATION_STATUSES = ["pending", "review", "shortlisted", "unsuccessful"] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];
export type JobApplication = { id: string; job: Vacancy; status: ApplicationStatus; appliedAt: string; updatedAt: string };
