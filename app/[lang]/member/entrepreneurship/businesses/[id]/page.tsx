import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Pencil } from "lucide-react";
import { PageHead } from "@/components/member/entrepreneurship/PageHead";
import { SubmitBusiness } from "@/components/member/entrepreneurship/SubmitBusiness";
import { VerificationBadge } from "@/components/member/entrepreneurship/VerificationBadge";
import styles from "@/components/member/entrepreneurship/Entrepreneurship.module.css";
import { shortDate } from "@/components/member/membership/format";
import { RetryButton } from "@/components/member/notifications/RetryButton";
import { memberPath } from "@/components/member/sections";
import { requireMember } from "@/lib/auth/member";
import { getBusinessReference, getMyBusiness } from "@/lib/data/businesses";
import { canSubmit, isLocked } from "@/lib/entrepreneurship/config";
import { placeOf } from "@/lib/entrepreneurship/place";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";

type Props = { params: Promise<{ lang: string; id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).portal.entrepreneurship.list.title } : {};
}

/** One own business: all its details, the verification status and TDSP's feedback. Someone else's id looks exactly like an unknown id (404). */
export default async function BusinessDetailPage({ params }: Props) {
  const { lang, id } = await params;
  if (!isLocale(lang)) notFound();
  const { membership } = await requireMember(lang);
  if (membership.kind !== "active") return null;
  const e = getDictionary(lang).portal.entrepreneurship;
  const d = e.detail;
  const base = memberPath(lang, "entrepreneurship");
  const [res, reference] = await Promise.all([getMyBusiness(id), getBusinessReference()]);
  if (res === "error") return <div role="alert" className={styles.empty}><strong>{e.list.loadError}</strong><RetryButton label={e.list.retry} /></div>;
  const b = res.business;
  if (!b) notFound();
  const na = e.list.notProvided;
  const v = (x: string | number | null) => (x === null || x === "" ? na : String(x));
  const row = (label: string, value: string) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>;
  const f = e.fields;
  const formal = b.registration_type === "formal";

  return (
    <>
      <Link href={`${base}/businesses`} className={styles.back}><ChevronLeft size={18} aria-hidden="true" />{d.back}</Link>
      <PageHead title={b.business_name} />
      <section className={styles.detailCard} aria-labelledby="biz-verification">
        <h2 id="biz-verification">{d.sections.verification}</h2>
        <dl className={styles.rows}>
          <div>
            <dt className={styles.srOnly}>{d.sections.verification}</dt>
            <dd><VerificationBadge status={b.verification_status} label={e.status[b.verification_status]} /><span className={styles.hint} style={{ display: "block", fontWeight: 400, marginTop: 4 }}>{e.statusHelp[b.verification_status]}</span></dd>
          </div>
          {b.submitted_at && row(d.submittedOn, shortDate(lang, b.submitted_at))}
          {b.reviewed_at && row(d.reviewedOn, shortDate(lang, b.reviewed_at))}
        </dl>
        {b.member_feedback && (b.verification_status === "requires_changes" || b.verification_status === "rejected") && (
          <div className={styles.feedback} style={{ margin: "var(--space-3)" }} role="note"><strong>{d.feedbackTitle}</strong><p>{b.member_feedback}</p></div>
        )}
      </section>

      <div className={styles.actionsRow}>
        {!isLocked(b.verification_status) && <Link href={`${base}/businesses/${b.id}/edit`} className={styles.btnOutline}><Pencil size={16} aria-hidden="true" />{d.edit}</Link>}
      </div>
      {isLocked(b.verification_status) && <p role="status" className={styles.note}>{d.lockedNote}</p>}
      {b.verification_status === "verified" && <p className={styles.hint}>{d.verifiedEditNote}</p>}
      {canSubmit(b.verification_status) && <SubmitBusiness id={b.id} dict={d} />}

      <section className={styles.detailCard} aria-labelledby="biz-basic"><h2 id="biz-basic">{d.sections.basic}</h2>
        <dl className={styles.rows}>
          {row(f.business_description, v(b.business_description))}
          {row(f.business_type, b.business_type ? e.types[b.business_type] : na)}
          {row(f.business_structure, b.business_structure ? e.structures[b.business_structure] : na)}
          {row(f.industry, v(b.industry))}
          {row(f.business_stage, b.business_stage ? e.stages[b.business_stage] : na)}
          {row(f.year_established, v(b.year_established))}
        </dl>
      </section>
      <section className={styles.detailCard} aria-labelledby="biz-reg"><h2 id="biz-reg">{d.sections.registration}</h2>
        <dl className={styles.rows}>
          {row(f.registration_type, e.regType[b.registration_type])}
          {formal ? <>{row(f.registration_authority, v(b.registration_authority))}{row(f.registration_number, v(b.registration_number))}{row(f.registration_date, b.registration_date ? shortDate(lang, b.registration_date) : na)}</> : row(f.registration_note, v(b.registration_note))}
        </dl>
      </section>
      <section className={styles.detailCard} aria-labelledby="biz-loc"><h2 id="biz-loc">{d.sections.location}</h2>
        <dl className={styles.rows}>{row(e.list.location, placeOf(b, reference) || na)}{row(f.physical_address, v(b.physical_address))}</dl>
      </section>
      <section className={styles.detailCard} aria-labelledby="biz-contact"><h2 id="biz-contact">{d.sections.contact}</h2>
        <dl className={styles.rows}>{row(f.phone, v(b.phone))}{row(f.email, v(b.email))}{row(f.website, v(b.website))}</dl>
      </section>
      <section className={styles.detailCard} aria-labelledby="biz-ops"><h2 id="biz-ops">{d.sections.operations}</h2>
        <dl className={styles.rows}>
          {row(f.main_products, v(b.main_products))}{row(f.target_customers, v(b.target_customers))}{row(f.number_of_employees, v(b.number_of_employees))}
          {row(f.value_chain_key, v(b.value_chain_key))}{row(f.challenges, v(b.challenges))}
        </dl>
      </section>
    </>
  );
}
