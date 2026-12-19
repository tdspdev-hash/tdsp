import { siteConfig } from "@/lib/site-config";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicBottomNav } from "@/components/PublicBottomNav";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteShell } from "@/components/SiteShell";
import { isLocale, locales } from "@/lib/i18n/config";
import { isPreview } from "@/lib/preview";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import "flag-icons/css/flag-icons.min.css";
import "../globals.css";
import styles from "./layout.module.css";

type LayoutProps = {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
};

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata({
  params,
}: Pick<LayoutProps, "params">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const dict = getDictionary(lang);
  return {
    metadataBase: new URL(siteConfig.url),
    title: {
      default: dict.meta.siteName,
      template: `%s | ${dict.meta.siteName}`,
    },
    description: dict.meta.description,
    // Link previews; page titles and descriptions are filled in by Next.js.
    openGraph: {
      type: "website",
      siteName: dict.meta.siteName,
      locale: lang === "sw" ? "sw_TZ" : "en_GB",
      images: [{ url: "/og-image.png", width: 1200, height: 630, alt: dict.meta.siteName }],
    },
    twitter: { card: "summary_large_image", images: ["/og-image.png"] },
    // Preview deployments stay out of search engines (see lib/preview.ts).
    ...(isPreview ? { robots: { index: false, follow: false } } : {}),
  };
}

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0a7a2f",
  // Lets the fixed bottom navigation respect the iPhone safe area.
  viewportFit: "cover",
};

export default async function RootLayout({ children, params }: LayoutProps) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const dict = getDictionary(lang);

  return (
    <html lang={lang}>
      <body>
        <a href="#main" className={styles.skip}>
          {dict.nav.skipToContent}
        </a>
        <SiteShell
          lang={lang}
          mainClassName={styles.main}
          header={<SiteHeader key="header" lang={lang} dict={dict} />}
          footer={<SiteFooter key="footer" lang={lang} dict={dict} />}
          bottomNav={<PublicBottomNav key="bottom-nav" lang={lang} nav={dict.nav} />}
        >
          {children}
        </SiteShell>
      </body>
    </html>
  );
}
