"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import type { Locale } from "@/lib/i18n/config";

type Props = {
  lang: Locale;
  header: ReactNode;
  footer: ReactNode;
  bottomNav: ReactNode;
  mainClassName: string;
  children: ReactNode;
};

/**
 * Public website chrome (header, footer, bottom bar) around every page EXCEPT the member
 * portal, the staff area and the agent area, which render their own shell (app/[lang]/member|staff|agent), including their own <main>.
 * Exact segment: "/en/membership" is a public page, not the member area.
 */
export function SiteShell({ lang, header, footer, bottomNav, mainClassName, children }: Props) {
  const pathname = usePathname();
  if (`${pathname}/`.startsWith(`/${lang}/member/`) || `${pathname}/`.startsWith(`/${lang}/agent/`) || (`${pathname}/`.startsWith(`/${lang}/staff/`) && !`${pathname}/`.startsWith(`/${lang}/staff/login/`))) return <>{children}</>;
  return (
    <>
      {header}
      <main id="main" className={mainClassName}>
        {children}
      </main>
      {footer}
      {bottomNav}
    </>
  );
}
