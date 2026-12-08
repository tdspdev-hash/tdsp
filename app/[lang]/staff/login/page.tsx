import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StaffLoginContent } from "@/components/account/StaffLoginContent";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";

type Props = { params: Promise<{ lang: string }> };

// Not indexed and not linked from the public site: it is a working entrance, not a page to advertise.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).staff.login.pageTitle, robots: { index: false, follow: false } } : {};
}

export default async function StaffLoginPage({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return <StaffLoginContent lang={lang} />;
}
