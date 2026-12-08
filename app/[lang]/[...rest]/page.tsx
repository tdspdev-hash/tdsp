import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";

/**
 * Catch-all: any path under /sw or /en that matches no page lands here and
 * raises a real 404, so the custom not-found page (and an HTTP 404 status) is
 * used for every unknown URL.
 */
export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).status.notFound.title } : {};
}

export default function UnknownPage() {
  notFound();
}
