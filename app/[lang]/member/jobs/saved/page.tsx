import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumb } from "@/components/Breadcrumb";
import { SavedJobsView } from "@/components/member/jobs/SavedJobsView";
import pm from "@/components/member/Profile.module.css";
import { memberPath } from "@/components/member/sections";
import { requireFeature } from "@/lib/auth/member";
import { getJobs } from "@/lib/data/jobs";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).jobsPage.savedPage.title } : {};
}

/** Kazi Nilizohifadhi. Open to every member category. */
export default async function SavedJobsPage({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { membership, allowed } = await requireFeature(lang, "jobs");
  if (membership.kind !== "active" || !allowed) return null;
  const dict = getDictionary(lang);
  const p = dict.jobsPage;
  const state = await getJobs(lang);
  return (
    <>
      <div className={pm.crumb}>
        <Breadcrumb label={p.crumbLabel} items={[{ label: dict.portal.nav.dashboard, href: memberPath(lang, "dashboard") }, { label: dict.portal.jobsMenu.parent, href: memberPath(lang, "jobs") }, { label: p.savedPage.title }]} />
      </div>
      <SavedJobsView lang={lang} dict={p} vacancies={state.kind !== "unavailable" ? state.vacancies : []} base={memberPath(lang, "jobs")} browseHref={memberPath(lang, "jobs")} today={new Date().toISOString().slice(0, 10)} />
    </>
  );
}
