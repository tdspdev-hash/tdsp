import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { LegalPage } from "@/components/legal/LegalPage";
import { isLocale } from "@/lib/i18n/config";
import { legalPath } from "@/lib/legal";
import { privacy } from "@/lib/legal/content";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: privacy[lang].title } : {};
}

/** Kiswahili address of the privacy page; the other language redirects to its own address. */
export default async function Page({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  if (lang !== "sw") redirect(legalPath(lang, "privacy"));
  return <LegalPage lang={lang} kind="privacy" />;
}
