import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Breadcrumb } from "@/components/Breadcrumb";
import { shortDate } from "@/components/member/membership/format";
import { PageBanner } from "@/components/staff/DashboardBlocks";
import { ApplicationDecision } from "@/components/staff/ApplicationDecision";
import { PaymentReview } from "@/components/staff/PaymentReview";
import { PrivateDetails } from "@/components/staff/PrivateDetails";
import styles from "@/components/staff/Staff.module.css";
import { requireStaff } from "@/lib/auth/staff";
import { getApplicationDetail, listApplications } from "@/lib/data/staff";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { staffPath } from "@/lib/staff/config";

type Props = { params: Promise<{ lang: string; id: string }> };
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).staff.membership.reviewPage.title, robots: { index: false, follow: false } } : {};
}

/**
 * Review one application on its own page: the applicant, their documents (photo and ID, opened on request and logged by
 * the database), the payment receipts (readable here), and the decision. Every action runs in the database, which checks the permission.
 */
export default async function ReviewApplication({ params }: Props) {
  const { lang, id } = await params;
  if (!isLocale(lang)) notFound();
  await requireStaff(lang);
  const s = getDictionary(lang).staff;
  const d = s.membership;
  const r = d.reviewPage;
  const base = staffPath(lang, "membership");
  const [detail, list] = await Promise.all([getApplicationDetail(id), listApplications(null)]);
  // The list is the fallback while migration 0029 is not installed: the summary and decision still work, the documents wait.
  const row = list.kind === "allowed" ? list.rows.find((x) => x.id === id) : undefined;
  if (detail.kind === "forbidden" || list.kind === "forbidden") return <p className={styles.empty} role="alert">{d.forbidden}</p>;
  if (detail.kind === "notfound" || (detail.kind === "missing" && !row)) return <><div className={styles.crumb}><Breadcrumb label={s.panel.crumbLabel} items={[{ label: s.nav.dashboard, href: staffPath(lang, "dashboard") }, { label: d.title, href: base }, { label: r.title }]} /></div><p className={styles.empty} role="alert">{r.notFound}</p><p><Link href={base} className={styles.btn}>{r.back}</Link></p></>;
  if (detail.kind === "error") return <p className={styles.empty} role="alert">{s.loadError}</p>;
  const a = detail.kind === "ok" ? detail.value : null;
  const name = (a?.fullName ?? row?.fullName) || d.notProvided;
  const status = a?.status ?? row?.status ?? "";
  const cat = (c: string | null | undefined) => (c ? d.categories[c as keyof typeof d.categories] ?? c : d.notProvided);
  const place = [a?.village, a?.ward, a?.district ?? row?.district, a?.region ?? row?.region].filter(Boolean).join(", ") || d.notProvided;
  const type = a?.applicantType ?? row?.applicantType ?? "";

  return (
    <>
      <div className={styles.crumb}><Breadcrumb label={s.panel.crumbLabel} items={[{ label: s.nav.dashboard, href: staffPath(lang, "dashboard") }, { label: d.title, href: base }, { label: name }]} /></div>
      <PageBanner title={`${r.title}: ${name}`} text={a?.reference ?? row?.reference ?? ""} actions={<Link href={base} className={styles.btn}><ArrowLeft size={16} aria-hidden="true" /> {r.back}</Link>} />
      <div className={styles.reviewGrid}>
        <section className={`${styles.section} ${styles.wide}`} aria-labelledby="rv-summary">
          <h2 id="rv-summary">{r.summary}</h2>
          <dl>
            <dt>{d.cols.name}</dt><dd>{name}</dd>
            <dt>{d.cols.ref}</dt><dd>{a?.reference ?? row?.reference}</dd>
            <dt>{d.cols.status}</dt><dd><span className={styles.badge} data-tone={status === "approved" ? "ok" : status === "rejected" ? "bad" : "wait"}>{d.appStatus[status as keyof typeof d.appStatus] ?? status}</span></dd>
            <dt>{d.cols.type}</dt><dd>{d.applicantTypes[type as keyof typeof d.applicantTypes] ?? type}{a?.applicantTypeOther ? ` (${a.applicantTypeOther})` : ""}</dd>
            <dt>{d.cols.category}</dt><dd>{cat(a?.requestedCategory ?? row?.requestedCategory)}</dd>
            <dt>{d.cols.place}</dt><dd>{place}</dd>
            {a?.occupation && <><dt>{r.occupation}</dt><dd>{a.occupation}</dd></>}
            <dt>{d.cols.date}</dt><dd>{shortDate(lang, a?.createdAt ?? row?.createdAt ?? new Date().toISOString())}</dd>
            {(a?.reviewedAt ?? row?.reviewedAt) && <><dt>{r.reviewedOn}</dt><dd>{shortDate(lang, (a?.reviewedAt ?? row?.reviewedAt) as string)}</dd></>}
            {a?.reviewNote && <><dt>{r.note}</dt><dd>{a.reviewNote}</dd></>}
          </dl>
        </section>
        <section className={`${styles.section} ${styles.wide}`} aria-labelledby="rv-docs">
          <h2 id="rv-docs">{r.documents}</h2>
          <p className={styles.muted}>{r.documentsNote}</p>
          {a?.userId ? <PrivateDetails userId={a.userId} d={s.panel.private} /> : <p className={styles.muted} role="status">{r.needsUpdate}</p>}
        </section>
        <section className={`${styles.section} ${styles.wide}`} aria-labelledby="rv-receipts">
          <h2 id="rv-receipts">{r.receipts}</h2>
          <p className={styles.muted}>{r.receiptsNote}</p>
          <PaymentReview applicationId={id} dict={d.payment} />
        </section>
        <section className={`${styles.section} ${styles.wide}`} aria-labelledby="rv-decision">
          <h2 id="rv-decision">{r.decisionTitle}</h2>
          <ApplicationDecision id={id} requestedCategory={a?.requestedCategory ?? row?.requestedCategory ?? null} d={d} decided={status !== "submitted"} />
        </section>
      </div>
    </>
  );
}
