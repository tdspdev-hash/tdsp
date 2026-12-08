import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumb } from "@/components/Breadcrumb";
import { JobDetail } from "@/components/jobs/JobDetail";
import pm from "@/components/member/Profile.module.css";
import { memberPath } from "@/components/member/sections";
import { requireFeature } from "@/lib/auth/member";
import { getJob, getJobs } from "@/lib/data/jobs";
import type { Vacancy } from "@/lib/jobs/config";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";

type Props = { params: Promise<{ lang: string; id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, id } = await params;
  return isLocale(lang) ? { title: getJob(lang, id)?.title ?? getDictionary(lang).jobsPage.detailCrumb } : {};
}

/** Maelezo ya Kazi inside the member portal. Same vacancy for every category; unknown ids are a 404. */
export default async function MemberJobPage({ params }: Props) {
  const { lang, id } = await params;
  if (!isLocale(lang)) notFound();
  const { membership, allowed } = await requireFeature(lang, "jobs");
  if (membership.kind !== "active" || !allowed) return null;
  const job = getJob(lang, id);
  if (!job) notFound();
  const related = (getJobs(lang).kind === "demo" ? (getJobs(lang) as { vacancies: Vacancy[] }).vacancies : []).filter((v) => v.id !== job.id && v.category === job.category).slice(0, 3);
  const dict = getDictionary(lang);
  const p = dict.jobsPage;
  return (
    <>
      <div className={pm.crumb}>
        <Breadcrumb label={p.crumbLabel} items={[{ label: dict.portal.nav.dashboard, href: memberPath(lang, "dashboard") }, { label: dict.portal.nav.jobs, href: memberPath(lang, "jobs") }, { label: p.detailCrumb }]} />
      </div>
      <JobDetail lang={lang} dict={p} job={job} backHref={memberPath(lang, "jobs")} today={new Date().toISOString().slice(0, 10)} related={related} hrefFor={(rid) => `${memberPath(lang, "jobs")}/${rid}`} />
    </>
  );
}
