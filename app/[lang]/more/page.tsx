import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { MoreContent } from "@/components/more/MoreContent";
import { isLocale, localizedSlug } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).morePage.title } : {};
}

/** Address of the public More page for "en" (the other language redirects here). */
export default async function Page({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  if (lang !== "en") redirect(`/${lang}/${localizedSlug("more", lang)}`);
  return <MoreContent lang={lang} />;
}
