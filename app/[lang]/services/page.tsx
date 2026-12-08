import { notFound, redirect } from "next/navigation";
import { isLocale } from "@/lib/i18n/config";

/** The Huduma overview was removed (8 Dec 2026): the menu lists every service. Old links go to the home page. */
export default async function ServicesRedirect({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  redirect(`/${lang}`);
}
