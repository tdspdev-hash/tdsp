"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { OwnPayment } from "@/lib/data/payment";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { getPaymentMethods } from "@/lib/membership/payment-details";
import { tsh } from "@/lib/membership/fees";
import { RECEIPT_MAX_BYTES, RECEIPT_TYPES, submitReceipt, type ReceiptError } from "@/lib/membership/payment";
import { Alert } from "../forms/Alert";
import lg from "./LoginContent.module.css";
import styles from "./MemberArea.module.css";

type Dict = Dictionary["accountPage"]["member"]["payment"];

/**
 * The receipt of the latest payment, and the upload form. The AMOUNT is shown, never typed: TDSP's database works it out
 * (the joining fee for an applicant, the saved package for a member). A receipt never counts as paid until staff verify it.
 */
export function PaymentCard({ userId, payment, open, amountDue, forLabel, dict: d }: { userId: string; payment: OwnPayment | null; open: boolean; amountDue: number | null; forLabel: string; dict: Dict }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ReceiptError | null>(null);
  const methods = getPaymentMethods();
  const canSend = open && amountDue !== null && (!payment || payment.status === "rejected" || payment.status === "verified");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const reference = String(form.get("reference") ?? "").trim();
    const paidOn = String(form.get("paidOn") ?? "");
    const file = form.get("receipt");
    if (reference.length < 4 || !paidOn) return setError("fields");
    if (!(file instanceof File) || !RECEIPT_TYPES[file.type] || file.size === 0 || file.size > RECEIPT_MAX_BYTES) return setError("file");
    setBusy(true);
    setError(null);
    const failed = await submitReceipt(userId, { reference, paidOn, file });
    setError(failed);
    setBusy(false);
    if (!failed) router.refresh();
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
            <dd>{payment.amount.toLocaleString("en-US")}{payment.joining > 0 ? ` (${d.forJoining})` : ""}</dd>
            <dt>{d.paidOn}</dt>
            <dd>{payment.paidOn}</dd>
          </dl>
          {payment.status === "rejected" && payment.reason && <p><strong>{d.reason}:</strong> {payment.reason}</p>}
        </>
      )}
      {canSend && (
        <form onSubmit={onSubmit} noValidate className={styles.receiptForm}>
          <p>{d.instructions}</p>
          <section aria-label={d.payTo.title} data-testid="payment-details">
            <h4>{d.payTo.title}</h4>
            {methods.length === 0 ? (
              <p role="status" data-testid="payment-details-missing">{d.payTo.notConfigured}</p>
            ) : (
              methods.map((m) => (
                <dl key={m.kind} className={styles.facts}>
                  {m.rows.map((r) => (<span key={r.key} style={{ display: "contents" }}><dt>{d.payTo[r.key]}</dt><dd>{r.value}</dd></span>))}
                </dl>
              ))
            )}
          </section>
          <dl className={styles.facts}>
            <dt>{d.amountDue}</dt>
            <dd><strong data-testid="amount-due">{tsh(amountDue)}</strong> ({forLabel})</dd>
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
