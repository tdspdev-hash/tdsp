"use client";

import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import type { OwnPayment } from "@/lib/data/payment";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { packageFee, tsh, type Fee, type Plan } from "@/lib/membership/fees";
import { MEMBERSHIP_CATEGORY_KEYS, type MembershipCategoryKey } from "@/lib/membership/categories";
import { RECEIPT_FAILED_KEY, RECEIPT_TYPES, checkReceipt, submitReceipt, type ReceiptError } from "@/lib/membership/payment";
import { Alert } from "../forms/Alert";
import { PayToDetails } from "../membership/PayToDetails";
import lg from "./LoginContent.module.css";
import styles from "./MemberArea.module.css";

type Dict = Dictionary["accountPage"]["member"]["payment"];

/**
 * The receipt of the latest payment, and the upload form. The AMOUNT is shown, never typed: TDSP's database works it out
 * (the joining fee for an applicant, the saved package for a member). A receipt never counts as paid until staff verify it.
 */
export function PaymentCard({ userId, payment, open, amountDue, forLabel, dict: d, packageChoice }: { userId: string; payment: OwnPayment | null; open: boolean; amountDue: number | null; forLabel: string; dict: Dict; /** An applicant pays the package with the joining fee: `amountDue` is then the joining fee alone. */ packageChoice?: { fees: Fee[]; category: MembershipCategoryKey | null; names: Record<MembershipCategoryKey, string>; yearly: string; monthly: string } }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ReceiptError | null>(null);
  const [category, setCategory] = useState<MembershipCategoryKey>(packageChoice?.category ?? "kawaida");
  const [plan, setPlan] = useState<Plan>("yearly");
  const failedAtSignUp = useSyncExternalStore(() => () => {}, () => window.sessionStorage.getItem(RECEIPT_FAILED_KEY) === "1", () => false);
  const price = packageChoice ? packageFee(packageChoice.fees, category, plan) : null;
  const due = packageChoice ? (amountDue === null || price === null ? null : amountDue + price) : amountDue;
  const canSend = open && due !== null && (!payment || payment.status === "rejected" || payment.status === "verified");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const reference = String(form.get("reference") ?? "").trim();
    const paidOn = String(form.get("paidOn") ?? "");
    const file = form.get("receipt");
    const chosen = file instanceof File && file.size > 0 ? file : null;
    const state = checkReceipt({ reference, paidOn, file: chosen });
    if (state !== "ok" || !chosen) return setError(state === "file" ? "file" : "fields");
    setBusy(true);
    setError(null);
    const failed = await submitReceipt(userId, { reference, paidOn, file: chosen, package: packageChoice ? { category, plan } : undefined });
    setError(failed);
    setBusy(false);
    if (!failed) { window.sessionStorage.removeItem(RECEIPT_FAILED_KEY); router.refresh(); }
  }

  return (
    <>
      {payment && (
        <>
          <dl className={styles.facts}>
            <dt>{d.statusLabel}</dt>
            <dd><strong>{d.status[payment.status]}</strong></dd>
            <dt>{d.reference}</dt>
            <dd>{payment.reference}</dd>
            <dt>{d.amount}</dt>
            <dd>{payment.amount.toLocaleString("en-US")}{payment.joining > 0 ? ` (${payment.amount > payment.joining ? d.forBoth : d.forJoining})` : ""}</dd>
            <dt>{d.paidOn}</dt>
            <dd>{payment.paidOn}</dd>
          </dl>
          {payment.status === "rejected" && payment.reason && <p><strong>{d.reason}:</strong> {payment.reason}</p>}
        </>
      )}
      {canSend && (
        <form onSubmit={onSubmit} noValidate className={styles.receiptForm}>
          {packageChoice && failedAtSignUp && !payment && <Alert kind="error">{d.signUpFailed}</Alert>}
          <p>{d.instructions}</p>
          {packageChoice && (
            <>
              <label>{d.packageLabel}
                <select name="category" value={category} onChange={(e) => setCategory(e.target.value as MembershipCategoryKey)}>
                  {MEMBERSHIP_CATEGORY_KEYS.map((k) => <option key={k} value={k}>{packageChoice.names[k]}</option>)}
                </select>
              </label>
              <label>{d.cycleLabel}
                <select name="plan" value={plan} onChange={(e) => setPlan(e.target.value as Plan)}>
                  <option value="yearly">{packageChoice.yearly}</option>
                  <option value="monthly">{packageChoice.monthly}</option>
                </select>
              </label>
            </>
          )}
          <PayToDetails d={d.payTo} listClassName={styles.facts} />
          <dl className={styles.facts}>
            <dt>{d.amountDue}</dt>
            <dd><strong data-testid="amount-due">{due === null ? "-" : tsh(due)}</strong> ({packageChoice ? d.forBoth : forLabel})</dd>
          </dl>
          <p>{d.amountNote}</p>
          <label>{d.reference}<input name="reference" maxLength={60} autoComplete="off" required /></label>
          <label>{d.paidOn}<input name="paidOn" type="date" required /></label>
          <label>{d.file}<input name="receipt" type="file" accept={Object.keys(RECEIPT_TYPES).join(",")} required /></label>
          <button type="submit" className={lg.submit} disabled={busy}>{busy ? d.sending : d.send}</button>
          {error && <Alert kind="error">{d.errors[error]}</Alert>}
        </form>
      )}
    </>
  );
}
