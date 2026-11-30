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
 * portal, which renders its own shell (app/[lang]/member/layout.tsx), including its own <main>.
 * Exact segment: "/en/membership" is a public page, not the member area.
 */
export function SiteShell({ lang, header, footer, bottomNav, mainClassName, children }: Props) {
  const pathname = usePathname();
  if (`${pathname}/`.startsWith(`/${lang}/member/`)) return <>{children}</>;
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
