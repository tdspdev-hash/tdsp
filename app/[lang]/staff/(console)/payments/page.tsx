import styles from "@/components/staff/Staff.module.css";
import { AdminEmptyState, AdminNotice, AdminPageHeader } from "@/components/staff/ui";
import { PaymentQueue } from "@/components/staff/PaymentQueue";
import { staffMetadata, staffPage } from "@/lib/staff/page";

type Props = { params: Promise<{ lang: string }> };
export const generateMetadata = ({ params }: Props) => staffMetadata(params, "payments");

/** Structure only: no payment tables exist and TDSP has approved no fee, channel or workflow. Nothing here moves money. */
export default async function StaffPayments({ params }: Props) {
  const { p, s, header } = await staffPage(params, "payments");
  const d = p.payments;
  const sections = [[d.records, d.noRecords], [d.queue, d.noQueue], [d.methods, d.noMethods], [d.receipts, d.noReceipts]] as const;
  return (
    <>
      <AdminPageHeader {...header} />
      <PaymentQueue dict={s.membership.payment} />
      <AdminNotice title={p.waitingTitle} items={Object.values(d.waiting)} />
      <div className={styles.grid}>
        {sections.map(([title, text]) => <section key={title} className={styles.card} aria-label={title}><h2>{title}</h2><AdminEmptyState title={text} /></section>)}
      </div>
      <section className={styles.section}>
        <h2>{d.flowTitle}</h2>
        <ol className={styles.steps}>{Object.values(d.flow).map((step) => <li key={step}>{step}</li>)}</ol>
      </section>
    </>
  );
}
