"use client";

import Image from "next/image";
import Link from "next/link";
import { Mail, MapPin, Phone, UserPlus, UserRound } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { accountPath } from "@/lib/navigation";
import { siteConfig } from "@/lib/site-config";
import { DesktopNav } from "./DesktopNav";
import { LanguageSwitcher } from "./LanguageSwitcher";
import ui from "./ui.module.css";
import { useSignedIn } from "./useSignedIn";
import styles from "./SiteHeader.module.css";

type Props = {
  lang: Locale;
  dict: Pick<Dictionary, "nav" | "meta">;
};

/**
 * One header, two presentations:
 *  - from 900px: dark contact strip + white header with horizontal navigation;
 *  - below 900px: compact app bar (logo, name, language switch). Navigation on
 *    small screens is the fixed bottom bar (see BottomNav), not a hamburger.
 * Account buttons: signed out = Ingia + Jiunge; signed in = one "My Account" link;
 */
export function SiteHeader({ lang, dict }: Props) {
  const { nav } = dict;
  const signedIn = useSignedIn();

  return (
    <>
      <aside className={styles.strip} aria-label={nav.contactStrip}>
        <div className={`containerWide ${styles.stripInner}`}>
          <ul className={styles.contactList}>
            <li>
              <Phone size={16} aria-hidden="true" />
              {siteConfig.phones.map((p, i) => (
                <span key={p.tel}>
                  {i > 0 && <span className={styles.sep}>|</span>}
                  <a href={`tel:${p.tel}`}>{p.display}</a>
                </span>
              ))}
            </li>
            <li>
              <Mail size={16} aria-hidden="true" />
              <a href={`mailto:${siteConfig.email}`}>{siteConfig.email}</a>
            </li>
            <li>
              <MapPin size={16} aria-hidden="true" />
              <span>{nav.location}</span>
            </li>
          </ul>
          <LanguageSwitcher lang={lang} label={nav.language} variant="strip" />
        </div>
      </aside>

      <header className={styles.header}>
        <div className={`containerWide ${styles.bar}`}>
          <Link href={`/${lang}`} className={styles.brand}>
            <Image
              src="/tdsp-logo.png"
              alt=""
              width={56}
              height={56}
              className={styles.logo}
              priority
            />
            <span className={styles.brandText}>
              {/* The full name next to the logo says what "TDSP" means, at every width. */}
              <span className={styles.brandName}>{nav.orgDisplay}</span>
            </span>
          </Link>

          <nav aria-label={nav.mainNav} id="site-nav" className={styles.desktopNav}>
            <DesktopNav lang={lang} nav={nav} linkClass={styles.navLink} activeClass={styles.navActive} />
          </nav>

          <div className={styles.actions}>
            {signedIn ? (
              <Link href={accountPath(lang)} className={`${ui.button} ${styles.joinButton}`}>
                <UserRound size={20} aria-hidden="true" />
                {nav.myAccount}
              </Link>
            ) : (
              <>
                <Link href={accountPath(lang)} className={styles.loginLink}>
                  {nav.login}
                </Link>
                <Link href={`/${lang}/join`} className={`${ui.button} ${styles.joinButton}`}>
                  <UserPlus size={20} aria-hidden="true" />
                  {nav.join}
                </Link>
              </>
            )}
          </div>

          <LanguageSwitcher
            lang={lang}
            label={nav.language}
            variant="compact"
            className={styles.mobileSwitch}
          />
        </div>
      </header>
    </>
  );
}
