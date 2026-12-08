"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { OwnPayment } from "@/lib/data/payment";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { RECEIPT_MAX_BYTES, RECEIPT_TYPES, submitReceipt, type ReceiptError } from "@/lib/membership/payment";
import { Alert } from "../forms/Alert";
import lg from "./LoginContent.module.css";
import styles from "./MemberArea.module.css";

type Dict = Dictionary["accountPage"]["member"]["payment"];

/** Upload form, or the state of the receipt already sent. A receipt never counts as paid until TDSP verifies it. */
export function PaymentCard({ userId, payment, open, dict: d }: { userId: string; payment: OwnPayment | null; open: boolean; dict: Dict }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ReceiptError | null>(null);
  const canSend = open && (!payment || payment.status === "rejected");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const reference = String(form.get("reference") ?? "").trim();
    const amount = Number(form.get("amount"));
    const paidOn = String(form.get("paidOn") ?? "");
    const file = form.get("receipt");
    if (reference.length < 4 || !Number.isInteger(amount) || amount < 1 || !paidOn) return setError("fields");
    if (!(file instanceof File) || !RECEIPT_TYPES[file.type] || file.size === 0 || file.size > RECEIPT_MAX_BYTES) return setError("file");
    setBusy(true);
    setError(null);
    const failed = await submitReceipt(userId, { reference, amount, paidOn, file });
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
            <dd>{payment.amount.toLocaleString("en-US")}</dd>
            <dt>{d.paidOn}</dt>
            <dd>{payment.paidOn}</dd>
          </dl>
          {payment.status === "rejected" && payment.reason && <p><strong>{d.reason}:</strong> {payment.reason}</p>}
        </>
      )}
      {canSend && (
        <form onSubmit={onSubmit} noValidate className={styles.receiptForm}>
          <p>{d.instructions}</p>
          <label>{d.reference}<input name="reference" maxLength={60} autoComplete="off" required /></label>
          <label>{d.amount}<input name="amount" type="number" inputMode="numeric" min={1} step={1} required /></label>
          <label>{d.paidOn}<input name="paidOn" type="date" required /></label>
          <label>{d.file}<input name="receipt" type="file" accept={Object.keys(RECEIPT_TYPES).join(",")} required /></label>
          <button type="submit" className={lg.submit} disabled={busy}>{busy ? d.sending : d.send}</button>
          {error && <Alert kind="error">{d.errors[error]}</Alert>}
        </form>
      )}
    </>
  );
}
