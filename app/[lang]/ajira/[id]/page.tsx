import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { JobDetailPublic } from "@/components/jobs/JobDetailPublic";
import { getJob } from "@/lib/data/jobs";
import { isLocale, localizedSlug } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";

type Props = { params: Promise<{ lang: string; id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, id } = await params;
  if (!isLocale(lang)) return {};
  return { title: (await getJob(lang, id))?.title ?? getDictionary(lang).jobsPage.detailCrumb };
}

/** Public Maelezo ya Kazi for "sw" (the other language redirects to its own address). */
export default async function Page({ params }: Props) {
  const { lang, id } = await params;
  if (!isLocale(lang)) notFound();
  if (lang !== "sw") redirect(`/${lang}/${localizedSlug("jobs", lang)}/${id}`);
  return <JobDetailPublic lang={lang} id={id} />;
}
