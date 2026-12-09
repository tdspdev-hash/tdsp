import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { LegalPage } from "@/components/legal/LegalPage";
import { isLocale } from "@/lib/i18n/config";
import { legalPath } from "@/lib/legal";
import { terms } from "@/lib/legal/content";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: terms[lang].title } : {};
}

/** Kiswahili address of the terms page; the other language redirects to its own address. */
export default async function Page({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  if (lang !== "sw") redirect(legalPath(lang, "terms"));
  return <LegalPage lang={lang} kind="terms" />;
}
