import type { MetadataRoute } from "next";
import { isPreview } from "@/lib/preview";
import { localizedSlug, locales, pageSlugs, type Locale } from "@/lib/i18n/config";
import { siteConfig } from "@/lib/site-config";

/**
 * Public, indexable pages only, in both languages, with language alternates. Excluded on purpose: sign-in, registration,
 * password pages, the member portal, staff, agent and admin areas, the hidden coming-soon page, redirect-only routes and
 * pages whose content is not approved yet (jobs and employers). Empty on a preview deployment (robots blocks it too).
 * Add a page here only when it is public, real and returns 200 in both languages.
 */
const SLUGGED = ["membership", "projects", "markets", "training", "providers", "documents", "contact", "news", "privacy", "terms"] as const satisfies readonly (keyof typeof pageSlugs)[];
const FIXED = ["about", "farmers-value-chain", "financial-linkage"] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  if (isPreview) return [];
  const base = siteConfig.url;
  const entries: { path: (l: Locale) => string }[] = [
    { path: (l) => `/${l}` },
    ...FIXED.map((p) => ({ path: (l: Locale) => `/${l}/${p}` })),
    ...SLUGGED.map((k) => ({ path: (l: Locale) => `/${l}/${localizedSlug(k, l)}` })),
  ];
  return entries.flatMap((e) =>
    locales.map((l) => ({
      url: `${base}${e.path(l)}`,
      alternates: { languages: Object.fromEntries(locales.map((x) => [x, `${base}${e.path(x)}`])) },
    })),
  );
}
