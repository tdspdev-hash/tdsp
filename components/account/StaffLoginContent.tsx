import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import type { Locale } from "@/lib/i18n/config";
import { LoginForm } from "./LoginForm";
import login from "./LoginContent.module.css";
import styles from "./StaffLoginContent.module.css";

/**
 * The one sign-in page for staff, admins and the super admin. It reuses the member login card and form
 * (variant "staff": no create-account link, goes to /staff). It proves identity only: what a person may do
 * is decided by the database, and anyone without staff power gets a 404 at /staff.
 */
export function StaffLoginContent({ lang }: { lang: Locale }) {
  const dict = getDictionary(lang);
  const d = dict.staff.login;
  return (
    <div className={`containerWide ${styles.wrap}`}>
      <div className={styles.panel}>
        <section className={login.card} aria-labelledby="staff-login-title">
          <div className={login.cardHead}>
            <span className={login.circle}><ShieldCheck size={38} strokeWidth={1.6} aria-hidden="true" /></span>
            <div>
              <h1 id="staff-login-title" className={styles.title}>{d.title}</h1>
              <p>{d.subtitle}</p>
            </div>
          </div>
          <LoginForm lang={lang} dict={dict} variant="staff" />
        </section>
        <p className={styles.notice}>{d.notice}</p>
        <Link href={`/${lang}/login`} className={styles.member}>{d.memberLink}</Link>
      </div>
    </div>
  );
}
