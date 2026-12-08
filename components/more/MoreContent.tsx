import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { MORE_GROUPS, pageHref } from "@/lib/navigation";
import { Breadcrumb } from "../Breadcrumb";
import { PAGE_ICONS } from "../navIcons";
import styles from "./More.module.css";

/** Public Zaidi / More page (/sw/zaidi, /en/more): every public section not on the bottom bar, in grouped cards. Reads the shared navigation config. */
export function MoreContent({ lang }: { lang: Locale }) {
  const dict = getDictionary(lang);
  const { nav, morePage: d } = dict;
  return (
    <div className={`containerWide ${styles.wrap}`}>
      <div style={{ "--bc-link": "var(--color-muted)", "--bc-current": "var(--color-forest)" } as React.CSSProperties}>
        <Breadcrumb label={d.crumb} items={[{ label: nav.welcome, href: `/${lang}` }, { label: nav.tabs.more }]} />
      </div>
      <h1>{d.title}</h1>
      <p className={styles.sub}>{d.subtitle}</p>
      {MORE_GROUPS.map((g) => (
        <section key={g.key} aria-labelledby={`more-${g.key}`} className={styles.group}>
          <h2 id={`more-${g.key}`}>{nav.menu[g.key]}</h2>
          <ul>
            {g.pages.map((k) => {
              const Icon = PAGE_ICONS[k];
              return (
                <li key={k}>
                  <Link href={pageHref(lang, k)}>
                    <span className={styles.icon}><Icon size={24} aria-hidden="true" /></span>
                    <span className={styles.text}><strong>{nav.pages[k].l}</strong><small>{nav.pages[k].d}</small></span>
                    <ChevronRight size={20} aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
