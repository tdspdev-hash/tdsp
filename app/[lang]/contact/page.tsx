import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ContactContent } from "@/components/contact/ContactContent";
import { getProject } from "@/lib/data/projects";
import { isLocale, localizedSlug } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ project?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: getDictionary(lang).contactPage.title };
}

/** English address of the contact page. Kiswahili lives at /sw/mawasiliano; /sw/contact redirects there. */
export default async function Page({ params, searchParams }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  if (lang !== "en") redirect(`/${lang}/${localizedSlug("contact", lang)}`);
  // "Give Us Funds" links here with ?project=<slug>. Only a PUBLISHED project is accepted; anything else is ignored.
  const { project: slug } = await searchParams;
  const found = slug && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) && slug.length <= 60 ? (await getProject(lang, slug)).project : undefined;
  return <ContactContent lang={lang} project={found ? { slug: found.slug, title: found.title } : undefined} />;
}
