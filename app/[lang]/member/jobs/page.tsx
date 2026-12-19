import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Briefcase } from "lucide-react";
import { Breadcrumb } from "@/components/Breadcrumb";
import { JobsView } from "@/components/member/jobs/JobsView";
import pm from "@/components/member/Profile.module.css";
import rq from "@/components/member/requests/Requests.module.css";
import { memberPath } from "@/components/member/sections";
import { requireFeature } from "@/lib/auth/member";
import { getJobs } from "@/lib/data/jobs";
import { getDemoApplications } from "@/lib/jobs/applications";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { jobsPath } from "@/lib/navigation";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).portal.nav.jobs } : {};
}

/** Ajira: the same published vacancies for EVERY member category (access is never tied to Kawaida, Hai or Premium). */
export default async function MemberJobsPage({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { membership, allowed } = await requireFeature(lang, "jobs");
  if (membership.kind !== "active" || !allowed) return null;
  const dict = getDictionary(lang);
  const d = dict.portal;
  const p = dict.jobsPage;
  const state = await getJobs(lang);
  const apps = getDemoApplications(lang) ?? [];
  return (
    <>
      <div className={pm.crumb}>
        <Breadcrumb label={p.crumbLabel} items={[{ label: d.nav.dashboard, href: memberPath(lang, "dashboard") }, { label: d.nav.jobs }]} />
      </div>
      {state.kind !== "unavailable" ? (
        <JobsView lang={lang} title={d.jobsMenu.parent} dict={p} vacancies={state.vacancies} base={memberPath(lang, "jobs")} today={new Date().toISOString().slice(0, 10)}
          menu={d.jobsMenu} appsTotal={apps.length} appsPending={apps.filter((a) => a.status === "pending" || a.status === "review").length}
          pendingLabel={p.pendingApps.toLowerCase()} />
      ) : (
        <>
          <div className={pm.titleBlock}><h1>{d.jobsMenu.parent}</h1><p className={pm.sub}>{p.subtitle}</p></div>
          <div className={rq.empty} role="status">
            <Briefcase size={36} aria-hidden="true" />
            <strong>{p.unavailableTitle}</strong>
            <p>{p.unavailable}</p>
            <Link href={jobsPath(lang)} className={rq.btnOutline}>{p.title}</Link>
          </div>
        </>
      )}
    </>
  );
}
