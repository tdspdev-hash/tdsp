import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Breadcrumb } from "@/components/Breadcrumb";
import { ApplicationReviewPage } from "@/components/staff/membership/ApplicationReviewPage";
import mv from "@/components/staff/membership/Membership.module.css";
import styles from "@/components/staff/Staff.module.css";
import { requireStaff } from "@/lib/auth/staff";
import { getApplicationDetail, listApplications, type StaffApplication } from "@/lib/data/staff";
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
  const reference = a?.reference ?? row?.reference ?? "";
  // The list row is what the shared review component shows; if only the detail exists, the row is built from it.
  const app: StaffApplication = row ?? { id, reference, fullName: a?.fullName ?? "", applicantType: a?.applicantType ?? "", requestedCategory: a?.requestedCategory ?? null, region: a?.region ?? null, district: a?.district ?? null, status: a?.status ?? "", createdAt: a?.createdAt ?? new Date().toISOString(), reviewedAt: a?.reviewedAt ?? null };

  return (
    <>
      <div className={styles.crumb}><Breadcrumb label={s.panel.crumbLabel} items={[{ label: s.nav.dashboard, href: staffPath(lang, "dashboard") }, { label: d.title, href: base }, { label: name }]} /></div>
      <header className={mv.head} style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: 12 }}>
        <div style={{ display: "grid", gap: 6 }}><h1>{d.ui.drawerTitle}</h1><p>{name} · {reference}</p></div>
        <Link href={base} className={styles.btn}><ArrowLeft size={16} aria-hidden="true" /> {r.back}</Link>
      </header>
      <section className={mv.pagePanel}>
        <ApplicationReviewPage row={app} lang={lang} d={d} privateDict={s.panel.private} backHref={base} />
      </section>
    </>
  );
}
