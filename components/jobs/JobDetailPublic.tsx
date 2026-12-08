import { notFound } from "next/navigation";
import { getJob, getJobs } from "@/lib/data/jobs";
import type { Vacancy } from "@/lib/jobs/config";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { employersPath, jobsPath } from "@/lib/navigation";
import { Breadcrumb } from "../Breadcrumb";
import { JobDetail } from "./JobDetail";


/** Public Maelezo ya Kazi (/sw/ajira/<id>, /en/jobs/<id>). Unknown or unpublished ids are a 404. */
export function JobDetailPublic({ lang, id }: { lang: Locale; id: string }) {
  const dict = getDictionary(lang);
  const job = getJob(lang, id);
  if (!job) notFound();
  const related = (getJobs(lang).kind === "demo" ? (getJobs(lang) as { vacancies: Vacancy[] }).vacancies : []).filter((v) => v.id !== job.id && v.category === job.category).slice(0, 3);
  const d = dict.jobsPage;
  return (
    <JobDetail lang={lang} dict={d} job={job} backHref={jobsPath(lang)} today={new Date().toISOString().slice(0, 10)} related={related} employerHref={`${employersPath(lang)}/${job.employerSlug}`} hrefFor={(rid) => `${jobsPath(lang)}/${rid}`}
      crumb={<Breadcrumb label={d.crumbLabel} items={[{ label: dict.nav.welcome, href: `/${lang}` }, { label: d.title, href: jobsPath(lang) }, { label: d.detailCrumb }]} />} />
  );
}
