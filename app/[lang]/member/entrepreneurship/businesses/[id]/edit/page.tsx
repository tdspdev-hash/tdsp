import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BusinessForm } from "@/components/member/entrepreneurship/BusinessForm";
import { PageHead } from "@/components/member/entrepreneurship/PageHead";
import styles from "@/components/member/entrepreneurship/Entrepreneurship.module.css";
import { RetryButton } from "@/components/member/notifications/RetryButton";
import { requireMember } from "@/lib/auth/member";
import { getBusinessReference, getMyBusiness } from "@/lib/data/businesses";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { toValues } from "@/lib/validation/business";

type Props = { params: Promise<{ lang: string; id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).portal.entrepreneurship.form.titleEdit } : {};
}

/** Edit one own business. Under review it is locked (the page shows why, and the database refuses the save as well). */
export default async function EditBusinessPage({ params }: Props) {
  const { lang, id } = await params;
  if (!isLocale(lang)) notFound();
  const { membership } = await requireMember(lang);
  if (membership.kind !== "active") return null;
  const e = getDictionary(lang).portal.entrepreneurship;
  const [res, reference] = await Promise.all([getMyBusiness(id), getBusinessReference()]);
  if (res === "error") return <div role="alert" className={styles.empty}><strong>{e.list.loadError}</strong><RetryButton label={e.list.retry} /></div>;
  if (!res.business) notFound();
  return (
    <>
      <PageHead title={e.form.titleEdit} text={res.business.business_name} />
      <BusinessForm lang={lang} dict={e} reference={reference} initial={toValues(res.business)} businessId={res.business.id} status={res.business.verification_status} />
    </>
  );
}
