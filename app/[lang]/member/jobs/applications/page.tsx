import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumb } from "@/components/Breadcrumb";
import { ApplicationsView } from "@/components/member/jobs/ApplicationsView";
import pm from "@/components/member/Profile.module.css";
import { memberPath } from "@/components/member/sections";
import { requireFeature } from "@/lib/auth/member";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getDemoApplications } from "@/lib/jobs/applications";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).jobsPage.appsPage.title } : {};
}

/** Maombi Yangu. Demo applications only (needs TDSP_DEMO_JOBS); with no demo data it is an empty state, never a made-up record. */
export default async function ApplicationsPage({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { membership, allowed } = await requireFeature(lang, "jobs");
  if (membership.kind !== "active" || !allowed) return null;
  const dict = getDictionary(lang);
  const p = dict.jobsPage;
  return (
    <>
      <div className={pm.crumb}>
        <Breadcrumb label={p.crumbLabel} items={[{ label: dict.portal.nav.dashboard, href: memberPath(lang, "dashboard") }, { label: dict.portal.jobsMenu.parent, href: memberPath(lang, "jobs") }, { label: p.appsPage.title }]} />
      </div>
      <ApplicationsView lang={lang} dict={p} rows={getDemoApplications(lang) ?? []} base={memberPath(lang, "jobs")} />
    </>
  );
}
