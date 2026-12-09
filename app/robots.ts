import type { MetadataRoute } from "next";
import { isPreview } from "@/lib/preview";
import { siteConfig } from "@/lib/site-config";

/** Blocks all crawlers on a preview deployment (SITE_PREVIEW=1); allows all otherwise. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: isPreview
      ? { userAgent: "*", disallow: "/" }
      : { userAgent: "*", allow: "/", disallow: ["/api/", "/en/member", "/sw/member", "/en/staff", "/sw/staff", "/en/agent", "/sw/agent"] },
    ...(isPreview ? {} : { sitemap: `${siteConfig.url}/sitemap.xml`, host: siteConfig.url }),
  };
}
