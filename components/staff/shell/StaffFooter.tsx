import Link from "next/link";
import type { Locale } from "@/lib/i18n/config";
import { legalPath } from "@/lib/legal";
import { contactPath } from "@/lib/navigation";
import styles from "./StaffShell.module.css";

/** The staff area's footer: organisation copyright and the links that exist (Privacy, Terms, Contact, Back to website). */
export function StaffFooter({ lang, copyright, privacy, terms, contact, back, label }: { lang: Locale; copyright: string; privacy: string; terms: string; contact: string; back: string; label: string }) {
  return (
    <footer className={styles.footer}>
      <div className={`containerWide ${styles.footerInner}`}>
        <p>{copyright}</p>
        <nav aria-label={label}>
          <Link href={legalPath(lang, "privacy")}>{privacy}</Link>
          <Link href={legalPath(lang, "terms")}>{terms}</Link>
          <Link href={contactPath(lang)}>{contact}</Link>
          <Link href={`/${lang}`}>{back}</Link>
        </nav>
      </div>
    </footer>
  );
}
