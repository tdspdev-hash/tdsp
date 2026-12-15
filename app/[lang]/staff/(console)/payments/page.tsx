import Link from "next/link";
import { ArrowRight } from "lucide-react";
import styles from "@/components/staff/Staff.module.css";
import { AdminErrorState, AdminPageHeader } from "@/components/staff/ui";
import { PaymentsLedger } from "@/components/staff/PaymentsLedger";
import { listMembershipPayments } from "@/lib/data/staff";
import { getPaymentMethods } from "@/lib/membership/payment-details";
import { staffPath } from "@/lib/staff/config";
import { staffMetadata, staffPage } from "@/lib/staff/page";

type Props = { params: Promise<{ lang: string }> };
export const generateMetadata = ({ params }: Props) => staffMetadata(params, "payments");
export const dynamic = "force-dynamic";

/**
 * Membership payments: totals, the full list and each receipt. Money moves outside the system; here staff only check receipts.
 * The payment details shown to members come from the site settings (never invented). Project gifts are on the Funding page.
 */
export default async function StaffPayments({ params }: Props) {
  const { lang, p, s, dict, header } = await staffPage(params, "payments");
  const d = p.payments;
  const labels = dict.accountPage.member.payment.payTo;
  const methods = getPaymentMethods();
  const list = await listMembershipPayments();
  return (
    <>
      <AdminPageHeader {...header} />
      {list.kind === "forbidden" ? <p className={styles.empty} role="alert">{d.noPermission}</p>
        : list.kind === "error" ? <AdminErrorState text={d.loadError} retry={s.retry} />
        : <PaymentsLedger rows={list.rows} history={list.history} lang={lang} d={d} pd={s.membership.payment} labels={p.table} />}
      <section className={styles.section} aria-label={d.methodsTitle} data-testid="staff-payment-methods">
        <h2>{d.methodsTitle}</h2>
        <p>{d.methodsNote}</p>
        {methods.length === 0 ? (
          <p role="status">{d.notConfigured}</p>
        ) : (
          methods.map((m) => (
            <dl key={m.kind}>
              {m.rows.map((r) => (<span key={r.key} style={{ display: "contents" }}><dt>{labels[r.key]}</dt><dd>{r.value}</dd></span>))}
            </dl>
          ))
        )}
        <p>{d.outsideNote}</p>
        <p><Link href={staffPath(lang, "funding")} className={styles.btn}>{d.fundingLink} <ArrowRight size={16} aria-hidden="true" /></Link> <span className={styles.muted}>{d.projectNote}</span></p>
      </section>
      <section className={styles.section}>
        <h2>{d.flowTitle}</h2>
        <ol className={styles.steps}>{Object.values(d.flow).map((step) => <li key={step}>{step}</li>)}</ol>
      </section>
    </>
  );
}
