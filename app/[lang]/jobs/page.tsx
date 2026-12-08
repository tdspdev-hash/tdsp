import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { JobsPublicContent } from "@/components/jobs/JobsPublicContent";
import { isLocale, localizedSlug } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).jobsPage.title } : {};
}

/** Address of the public Ajira page for "en" (the other language redirects here). */
export default async function Page({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  if (lang !== "en") redirect(`/${lang}/${localizedSlug("jobs", lang)}`);
  return <JobsPublicContent lang={lang} />;
}
