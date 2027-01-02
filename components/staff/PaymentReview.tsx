"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { sendPaymentReceipt } from "@/app/actions/receipt";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { createClient } from "@/lib/supabase/client";
import { DocumentPreview } from "./DocumentPreview";
import styles from "./Staff.module.css";

type Dict = Dictionary["staff"]["membership"]["payment"];
export type PaymentRow = { id: string; transaction_ref: string; amount_tzs: number; paid_on: string; plan: "yearly" | "monthly" | null; category: "kawaida" | "hai" | "premium" | null; joining_tzs: number; status: "submitted" | "verified" | "rejected"; reject_reason: string | null };

/** Receipts of one application. Opening a file is logged by the database; the link lasts 60 seconds. */
export function PaymentReview({ applicationId, dict: d, withApproval = false, onLoaded }: { applicationId: string; dict: Dict; /** Shown beside the decision: approving verifies the receipt, so only "reject" is offered here. */ withApproval?: boolean; /** The receipts this person may see, or "forbidden" when they may not verify payments. */ onLoaded?: (rows: PaymentRow[] | "forbidden") => void }) {
  const [rows, setRows] = useState<PaymentRow[] | "forbidden" | "error" | "loading">("loading");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [link, setLink] = useState<{ id: string; url: string; path: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const [sent, setSent] = useState<string | null>(null);
  const { lang } = useParams<{ lang: string }>();

  useEffect(() => {
    let live = true;
    createClient().rpc("staff_application_payments", { p_application: applicationId }).then(({ data, error }) => {
      if (!live) return;
      // Migration 0022 not applied: show nothing rather than an error.
      if (error) setRows(error.code === "42501" ? "forbidden" : ["PGRST202", "42883"].includes(error.code ?? "") ? [] : "error");
      else setRows((data as PaymentRow[] | null) ?? []);
    });
    return () => { live = false; };
  }, [applicationId, version]);

  async function open(id: string) {
    setMessage(null);
    const supabase = createClient();
    const path = await supabase.rpc("staff_open_receipt", { p_payment: id });
    const signed = path.error ? null : await supabase.storage.from("payment-receipts").createSignedUrl(path.data as string, 60);
    if (!signed?.data) return setMessage(d.openFailed);
    setLink({ id, url: signed.data.signedUrl, path: path.data as string });
  }

  async function decide(id: string, decision: "verified" | "rejected") {
    if (decision === "rejected" && !reason.trim()) return setMessage(d.reasonRequired);
    setBusy(true);
    setMessage(null);
    const { error } = await createClient().rpc("review_membership_payment", { p_payment: id, p_decision: decision, p_reason: reason.trim() || undefined });
    setBusy(false);
    if (error) return setMessage(error.message.includes("own_") ? d.own : d.failed);
    if (decision === "verified") setSent((await sendPaymentReceipt(id).catch(() => "failed")) === "sent" ? d.receiptSent : d.receiptNotSent);
    setReason("");
    setVersion((v) => v + 1);
  }

  useEffect(() => {
    if (rows !== "loading" && rows !== "error") onLoaded?.(rows);
  }, [rows, onLoaded]);

  if (rows === "loading") return null;
  if (rows === "forbidden") return <p>{d.noPermission}</p>;
  if (rows === "error") return <p role="alert">{d.loadError}</p>;
  return (
    <div role="group" aria-label={d.title}>
      <h4>{d.title}</h4>
      {rows.length === 0 && <p>{d.none}</p>}
      {rows.map((p) => (
        <div key={p.id} className={styles.form}>
          <dl>
            <dt>{d.kind}</dt><dd><strong>{p.plan ? `${d.kinds.package}: ${p.category ? d.cats[p.category] : ""}, ${d.cycles[p.plan]}` : d.kinds.joining}</strong></dd>
            <dt>{d.status}</dt><dd>{d.statuses[p.status]}</dd>
            <dt>{d.reference}</dt><dd>{p.transaction_ref}</dd>
            <dt>{d.amount}</dt><dd>{p.amount_tzs.toLocaleString("en-US")}</dd>
            {p.joining_tzs > 0 && <><dt>{d.breakdown}</dt><dd>{p.joining_tzs.toLocaleString("en-US")}</dd></>}
            <dt>{d.paidOn}</dt><dd>{p.paid_on}</dd>
          </dl>
          {p.joining_tzs > 0 && !p.plan && <p>{d.joiningNote}</p>}
          {p.reject_reason && <p>{p.reject_reason}</p>}
          <button type="button" className={styles.btn} onClick={() => open(p.id)}>{d.open}</button>
          {link?.id === p.id && <DocumentPreview url={link.url} path={link.path} title={d.title} openLabel={d.view} failedLabel={d.openFailed} />}
          {p.status === "verified" && <a className={styles.btn} href={`/${lang}/staff/payments/receipt/${p.id}`} download>{d.downloadReceipt}</a>}
          {p.status === "submitted" && (
            <>
              <label>{d.reason}<textarea rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} /></label>
              {!withApproval && <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} disabled={busy} onClick={() => decide(p.id, "verified")}>{d.verify}</button>}
              <button type="button" className={styles.btn} disabled={busy} onClick={() => decide(p.id, "rejected")}>{d.reject}</button>
            </>
          )}
        </div>
      ))}
      {sent && <p role="status" className={styles.muted}>{sent}</p>}
      {message && <p role="status" className={styles.msg} data-tone="bad">{message}</p>}
    </div>
  );
}
