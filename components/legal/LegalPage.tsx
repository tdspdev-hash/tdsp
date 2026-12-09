import Link from "next/link";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import type { Locale } from "@/lib/i18n/config";
import { contactPath } from "@/lib/navigation";
import { siteConfig } from "@/lib/site-config";
import { legalDate, legalPath, type LegalKind } from "@/lib/legal";
import { legalChrome, privacy, terms } from "@/lib/legal/content";
import { Breadcrumb } from "../Breadcrumb";
import styles from "./LegalPage.module.css";

/** Shared body of the Privacy Policy and the Terms and Conditions (both languages). Text lives in lib/legal/content.ts. */
export function LegalPage({ lang, kind }: { lang: Locale; kind: LegalKind }) {
  const dict = getDictionary(lang);
  const doc = (kind === "privacy" ? privacy : terms)[lang];
  const other: LegalKind = kind === "privacy" ? "terms" : "privacy";
  const otherDoc = (other === "privacy" ? privacy : terms)[lang];
  const chrome = legalChrome[lang];
  const phone = siteConfig.phones[0];
  return (
    <div className="container">
      <div className={styles.crumb}>
        <Breadcrumb label={chrome.breadcrumbLabel} items={[{ label: dict.nav.welcome, href: `/${lang}` }, { label: doc.crumb }]} />
      </div>
      <article className={styles.doc} data-testid={`legal-${kind}`}>
        <h1>{doc.title}</h1>
        <p className={styles.updated}>{doc.updated.replace("{date}", legalDate(lang))}</p>
        <p className={styles.intro}>{doc.intro}</p>
        {doc.sections.map((s) => (
          <section key={s.title} aria-labelledby={`s-${s.title.slice(0, 2).trim()}`}>
            <h2 id={`s-${s.title.slice(0, 2).trim()}`}>{s.title}</h2>
            {s.paragraphs?.map((p) => <p key={p}>{p}</p>)}
            {s.items && <ul>{s.items.map((i) => <li key={i}>{i}</li>)}</ul>}
          </section>
        ))}
        <section className={styles.contact} aria-labelledby="legal-contact">
          <h2 id="legal-contact">{chrome.contactTitle}</h2>
          <p>{chrome.contactText}</p>
          <ul>
            <li>{chrome.phone}: <a href={`tel:${phone.tel}`}>{phone.display}</a></li>
            <li>{chrome.email}: <a href={`mailto:${siteConfig.email}`}>{siteConfig.email}</a></li>
          </ul>
          <p><Link href={contactPath(lang)}>{chrome.contactLink}</Link></p>
        </section>
        <p className={styles.other}>{chrome.otherDoc}: <Link href={legalPath(lang, other)}>{otherDoc.title}</Link></p>
      </article>
    </div>
  );
}
