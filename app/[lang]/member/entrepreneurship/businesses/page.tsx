import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BusinessList } from "@/components/member/entrepreneurship/BusinessList";
import { PageHead } from "@/components/member/entrepreneurship/PageHead";
import styles from "@/components/member/entrepreneurship/Entrepreneurship.module.css";
import { RetryButton } from "@/components/member/notifications/RetryButton";
import { requireMember } from "@/lib/auth/member";
import { getBusinessReference, getMyBusinesses } from "@/lib/data/businesses";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).portal.entrepreneurship.list.title } : {};
}

/** My Businesses: the member's own businesses only (the database function uses auth.uid()). */
export default async function BusinessesPage({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { membership } = await requireMember(lang);
  if (membership.kind !== "active") return null;
  const e = getDictionary(lang).portal.entrepreneurship;
  const [state, reference] = await Promise.all([getMyBusinesses(), getBusinessReference()]);
  return (
    <>
      <PageHead title={e.list.title} text={e.list.subtitle} />
      {state.kind === "error" ? <div role="alert" className={styles.empty}><strong>{e.list.loadError}</strong><RetryButton label={e.list.retry} /></div>
        : state.kind === "unavailable" ? <p role="status" className={styles.note}>{e.list.unavailable}</p>
        : <BusinessList lang={lang} dict={e} rows={state.rows} reference={reference} />}
    </>
  );
}
