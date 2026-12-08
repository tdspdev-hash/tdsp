import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/member/entrepreneurship/PageHead";
import styles from "@/components/member/entrepreneurship/Entrepreneurship.module.css";
import { memberPath } from "@/components/member/sections";
import { requireMember } from "@/lib/auth/member";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";

type Props = { params: Promise<{ lang: string }> };
const ITEMS = ["development", "mentorship", "planning", "literacy", "market", "training"] as const;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).portal.entrepreneurship.services.title } : {};
}

/**
 * Business Services. TDSP has approved NO business-support service yet, so every category is shown as awaiting approval (a state, not a claim).
 * Nothing is submitted from here: requests go through the existing Maombi ya Huduma page. When TDSP approves a service, change its state here.
 */
export default async function BusinessServicesPage({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { membership } = await requireMember(lang);
  if (membership.kind !== "active") return null;
  const s = getDictionary(lang).portal.entrepreneurship.services;
  return (
    <>
      <PageHead title={s.title} text={s.intro} />
      <p className={`${styles.note} ${styles.noteWarn}`} role="note">{s.disclaimer}</p>
      <ul className={styles.serviceList} aria-label={s.legend}>
        {ITEMS.map((k) => (
          <li key={k} className={styles.service} data-testid={`svc-${k}`}>
            <strong>{s.items[k].name}</strong>
            <p>{s.items[k].text}</p>
            <span className={styles.pill}>{s.states.awaiting}</span>
          </li>
        ))}
      </ul>
      <section className={styles.card}>
        <h2>{s.requestTitle}</h2>
        <p className={styles.muted}>{s.requestText}</p>
        <Link href={memberPath(lang, "service-requests")} className={styles.btnOutline}>{s.requestCta}</Link>
      </section>
    </>
  );
}
