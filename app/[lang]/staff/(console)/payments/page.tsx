import styles from "@/components/staff/Staff.module.css";
import { AdminErrorState, AdminPageHeader } from "@/components/staff/ui";
import { PaymentsView } from "@/components/staff/payments/PaymentsView";
import { PaymentsInfo } from "@/components/staff/payments/PaymentsInfo";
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
  const methods = getPaymentMethods();
  const list = await listMembershipPayments();
  return (
    <>
      <AdminPageHeader {...header} />
      {list.kind === "forbidden" ? <p className={styles.empty} role="alert">{d.noPermission}</p>
        : list.kind === "error" ? <AdminErrorState text={d.loadError} retry={s.retry} />
        : <PaymentsView rows={list.rows} history={list.history} lang={lang} p={d} pd={s.membership.payment} />}
      <PaymentsInfo methods={methods} labels={dict.accountPage.member.payment.payTo} p={d} fundingHref={staffPath(lang, "funding")} />
    </>
  );
}
