import Link from "next/link";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import styles from "./Member.module.css";

/** The one footer of the member, agent and staff areas. */
export function PortalFooter({ lang }: { lang: Locale }) {
  const dict = getDictionary(lang);
  return (
    <footer className={styles.footer}>
      <div className={`containerWide ${styles.footerInner}`}>
        <p>{dict.meta.orgName} &middot; &copy; {dict.footer.rights}</p>
        <Link href={`/${lang}`}>{dict.portal.backToSite}</Link>
      </div>
    </footer>
  );
}
