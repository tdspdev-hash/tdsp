import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { EmployerProfile } from "@/components/jobs/EmployerProfile";
import { getEmployer } from "@/lib/data/jobs";
import { isLocale, localizedSlug } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";

type Props = { params: Promise<{ lang: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!isLocale(lang)) return {};
  return { title: getEmployer(lang, slug)?.employer.name ?? getDictionary(lang).jobsPage.employerPage.crumb };
}

/** Public employer profile for "en" (the other language redirects to its own address). */
export default async function Page({ params }: Props) {
  const { lang, slug } = await params;
  if (!isLocale(lang)) notFound();
  if (lang !== "en") redirect(`/${lang}/${localizedSlug("employers", lang)}/${slug}`);
  return <EmployerProfile lang={lang} slug={slug} />;
}
