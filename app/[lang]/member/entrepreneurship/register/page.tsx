import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BusinessForm } from "@/components/member/entrepreneurship/BusinessForm";
import { PageHead } from "@/components/member/entrepreneurship/PageHead";
import { requireMember } from "@/lib/auth/member";
import { getBusinessReference } from "@/lib/data/businesses";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { emptyBusiness } from "@/lib/validation/business";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).portal.entrepreneurship.menu.register } : {};
}

/** Register a business (any active member, any category). The reference lists are empty until TDSP supplies them; the form says so. */
export default async function RegisterBusinessPage({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { membership } = await requireMember(lang);
  if (membership.kind !== "active") return null;
  const e = getDictionary(lang).portal.entrepreneurship;
  const reference = await getBusinessReference();
  return (
    <>
      <PageHead title={e.form.titleNew} />
      <BusinessForm lang={lang} dict={e} reference={reference} initial={emptyBusiness} businessId={null} status={null} />
    </>
  );
}
