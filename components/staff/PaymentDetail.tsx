"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { StaffPayment } from "@/lib/data/staff";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import type { Locale } from "@/lib/i18n/config";
import { DocumentPreview } from "./DocumentPreview";
import styles from "./Staff.module.css";

type PD = Dictionary["staff"]["membership"]["payment"];
type D = Dictionary["staff"]["panel"]["payments"];

/** One payment: its facts, the receipt read on the page, and (while it waits) verify or reject. The decision runs in the database, which refuses the person who recorded it and anyone without payments.verify. */
export function PaymentDetail({ row, d, pd, lang }: { row: StaffPayment; d: D; pd: PD; lang: Locale }) {
  const router = useRouter();
  const [receipt, setReceipt] = useState<{ url: string; path: string } | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const day = (iso: string) => new Intl.DateTimeFormat(lang === "sw" ? "sw-TZ" : "en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Africa/Dar_es_Salaam" }).format(new Date(iso));

  async function open() {
    setMessage(null);
    const supabase = createClient();
    const path = await supabase.rpc("staff_open_receipt", { p_payment: row.id });
    const signed = path.error ? null : await supabase.storage.from("payment-receipts").createSignedUrl(path.data as string, 60);
    if (!signed?.data) return setMessage({ tone: "bad", text: pd.openFailed });
    setReceipt({ url: signed.data.signedUrl, path: path.data as string });
  }
  async function decide(decision: "verified" | "rejected") {
    if (decision === "rejected" && !reason.trim()) return setMessage({ tone: "bad", text: pd.reasonRequired });
    setBusy(true); setMessage(null);
    const { error } = await createClient().rpc("review_membership_payment", { p_payment: row.id, p_decision: decision, p_reason: reason.trim() || undefined });
    setBusy(false);
    if (error) return setMessage({ tone: "bad", text: error.message.includes("own_") ? pd.own : pd.failed });
    setReason("");
    setMessage({ tone: "ok", text: pd.statuses[decision] });
    router.refresh();
  }

  const kind = row.plan ? `${pd.kinds.package}: ${row.category ? pd.cats[row.category as keyof typeof pd.cats] ?? row.category : ""}, ${pd.cycles[row.plan]}` : pd.kinds.joining;
  const tone = row.status === "verified" ? "ok" : row.status === "rejected" ? "bad" : "wait";
  return (
    <>
      {message && <p role="status" className={styles.banner} data-tone={message.tone}>{message.text}</p>}
      <section aria-label={d.detailsTitle} className={styles.payCard}>
        <div className={styles.paySummary}>
          <div>
            <small>{pd.amount}</small>
            <strong>TSh {row.amount.toLocaleString("en-US")}</strong>
            <span>{kind}</span>
          </div>
          <span className={styles.badge} data-tone={tone}>{d.statusLabels[row.status]}</span>
        </div>
        <dl className={styles.facts}>
          <div><dt>{pd.person}</dt><dd>{row.name || "-"}</dd></div>
          <div><dt>{pd.number}</dt><dd>{row.memberNumber ?? pd.noNumber}</dd></div>
          <div><dt>{pd.paidOn}</dt><dd>{row.paidOn ? day(row.paidOn) : "-"}</dd></div>
          <div><dt>{pd.reference}</dt><dd>{row.reference}</dd></div>
          {row.joining > 0 && row.plan && <div><dt>{pd.breakdown}</dt><dd>{row.joining.toLocaleString("en-US")}</dd></div>}
          {row.verifiedBy && <div><dt>{d.checkedBy}</dt><dd>{row.verifiedBy}</dd></div>}
          {row.verifiedAt && <div><dt>{d.checkedOn}</dt><dd>{day(row.verifiedAt)}</dd></div>}
          {row.rejectReason && <div><dt>{pd.reason}</dt><dd>{row.rejectReason}</dd></div>}
        </dl>
        {row.joining > 0 && <p className={styles.callout}>{pd.joiningNote}</p>}
      </section>
      <section aria-label={d.receiptTitle} className={styles.payCard}>
        <h3>{d.receiptTitle}</h3>
        {receipt ? <DocumentPreview url={receipt.url} path={receipt.path} title={d.receiptTitle} openLabel={pd.view} failedLabel={pd.openFailed} />
          : <button type="button" className={styles.btn} onClick={open}>{d.viewReceipt}</button>}
      </section>
      {row.status === "submitted" && (
        <section className={`${styles.payCard} ${styles.form}`} aria-label={pd.verify}>
          <label>{pd.reason}<textarea rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} /></label>
          <div className={styles.actionRow}>
            <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} disabled={busy} onClick={() => decide("verified")}>{pd.verify}</button>
            <button type="button" className={styles.btn} disabled={busy} onClick={() => decide("rejected")}>{pd.reject}</button>
          </div>
        </section>
      )}
      {row.applicationId && <p className={styles.modalFoot}><Link href={`/${lang}/staff/membership/${row.applicationId}`} className={styles.btn}>{d.openApplication}</Link></p>}
    </>
  );
}
