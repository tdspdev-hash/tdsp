import Link from "next/link";
import { localizedSlug, type Locale } from "@/lib/i18n/config";
import { accountPath, contactPath, newsPath } from "@/lib/navigation";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { legalPath } from "@/lib/legal";
import styles from "./SiteFooter.module.css";

export function SiteFooter({
  lang,
  dict,
}: {
  lang: Locale;
  dict: Pick<Dictionary, "footer" | "meta" | "nav">;
}) {
  const links = [
    { href: `/${lang}/about`, label: dict.nav.about },
    { href: `/${lang}/${localizedSlug("markets", lang)}`, label: dict.nav.pages.markets.l },
    { href: `/${lang}/${localizedSlug("membership", lang)}`, label: dict.nav.membership },
    { href: `/${lang}/${localizedSlug("projects", lang)}`, label: dict.nav.projects },
    { href: `/${lang}/${localizedSlug("documents", lang)}`, label: dict.nav.documents },
    { href: newsPath(lang), label: dict.nav.newsOpportunities },
    { href: contactPath(lang), label: dict.nav.contact },
    { href: accountPath(lang), label: dict.nav.tabs.account },
  ];
  return (
    <footer className={styles.footer}>
      <div className="container">
        <nav aria-label={dict.footer.linksLabel}>
          <ul className={styles.links}>
            {links.map((l) => (
              <li key={l.href}>
                <Link href={l.href}>{l.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <p className={styles.small}>
          {dict.meta.orgName} &middot; &copy; {dict.footer.rights}
          {" "}&middot; <Link href={legalPath(lang, "privacy")}>{dict.footer.privacy}</Link>
          {" "}&middot; <Link href={legalPath(lang, "terms")}>{dict.footer.terms}</Link>
        </p>
      </div>
    </footer>
  );
}
