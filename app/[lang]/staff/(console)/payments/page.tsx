import styles from "@/components/staff/Staff.module.css";
import { AdminPageHeader } from "@/components/staff/ui";
import { PaymentQueue } from "@/components/staff/PaymentQueue";
import { getPaymentMethods } from "@/lib/membership/payment-details";
import { staffMetadata, staffPage } from "@/lib/staff/page";

type Props = { params: Promise<{ lang: string }> };
export const generateMetadata = ({ params }: Props) => staffMetadata(params, "payments");

/** The receipt queue is live. The payment details come from the site settings (never invented); money moves outside the system. */
export default async function StaffPayments({ params }: Props) {
  const { p, s, dict, header } = await staffPage(params, "payments");
  const d = p.payments;
  const labels = dict.accountPage.member.payment.payTo;
  const methods = getPaymentMethods();
  return (
    <>
      <AdminPageHeader {...header} />
      <PaymentQueue dict={s.membership.payment} />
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
      </section>
      <section className={styles.section}>
        <h2>{d.flowTitle}</h2>
        <ol className={styles.steps}>{Object.values(d.flow).map((step) => <li key={step}>{step}</li>)}</ol>
      </section>
    </>
  );
}
