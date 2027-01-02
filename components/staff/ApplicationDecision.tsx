"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { sendApprovalNotice } from "@/app/actions/approval";
import { sendPaymentReceipt } from "@/app/actions/receipt";
import { createClient } from "@/lib/supabase/client";
import { CATEGORIES } from "@/lib/staff/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { failure, type Result } from "./MembershipView";
import { PaymentReview, type PaymentRow } from "./PaymentReview";
import styles from "./membership/Membership.module.css";

type Dict = Dictionary["staff"]["membership"];
type Decision = "approved" | "rejected" | "needs_correction";

/** The decision on one application (approve, reject, send back). The same database function and checks as before; the choice is now radio buttons and a consequential action asks for one more confirmation. */
export function ApplicationDecision({ id, requestedCategory, d, decided, onCancel }: { id: string; requestedCategory: string | null; d: Dict; /** The application is no longer waiting. The message of a decision just made stays on screen. */ decided: boolean; onCancel?: () => void }) {
  const router = useRouter();
  const u = d.ui;
  const [decision, setDecision] = useState<Decision>("approved");
  const [category, setCategory] = useState("");
  const [note, setNote] = useState("");
  const [paid, setPaid] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>(null);
  /** null until the receipts have loaded. "forbidden": this person cannot verify money, so the older approval is used. */
  const [receipts, setReceipts] = useState<PaymentRow[] | "forbidden" | null>(null);
  const live = Array.isArray(receipts) ? receipts.filter((p) => p.status !== "rejected") : [];
  const receipt = live.find((p) => p.status === "submitted") ?? live[0] ?? null;
  const missing = Array.isArray(receipts) && !receipt;
  const cat = (c: string) => d.categories[c as keyof typeof d.categories] ?? c;

  // Validation first (same rules as before), then the confirmation step.
  function ask() {
    if (decision === "approved" && missing) return setResult({ tone: "bad", text: d.errors.paymentMissing });
    if (decision === "approved" && !paid) return setResult({ tone: "bad", text: d.errors.paymentRequired });
    if (decision !== "approved" && !note.trim()) return setResult({ tone: "bad", text: d.errors.noteRequired });
    setResult(null); setConfirming(true);
  }

  async function apply() {
    setBusy(true); setResult(null);
    const supabase = createClient();
    // With a receipt in view, one call verifies it and approves (0043): both happen or neither does.
    const { data, error } = decision === "approved" && receipt
      ? await supabase.rpc("staff_approve_application", { p_id: id, p_note: note.trim() || undefined })
      : await supabase.rpc("review_membership_application", { p_id: id, p_decision: decision, p_note: note.trim() || undefined, p_category: decision === "approved" && category ? category : undefined });
    setConfirming(false);
    if (error) { setBusy(false); return setResult({ tone: "bad", text: failure(d, error.code, error.message) }); }
    let text = d.doneSaved;
    if (decision === "approved") {
      // The approval is already saved; the email result is reported separately and never hides it.
      const mail = await sendApprovalNotice(id).catch(() => "failed" as const);
      text = `${d.doneApproved.replace("{n}", String(data ?? ""))} ${mail === "sent" ? d.emailSent : d.emailNotSent}`;
      if (receipt) text += ` ${(await sendPaymentReceipt(receipt.id).catch(() => "failed")) === "sent" ? d.payment.receiptSent : d.payment.receiptNotSent}`;
    }
    setBusy(false); setResult({ tone: "ok", text });
    router.refresh();
  }

  if (decided) return <div className={styles.decision} role="group" aria-label={u.decisionTitle}><h3>{u.decisionTitle}</h3>{result ? <p role="status" className={styles.msg} data-tone={result.tone}>{result.text}</p> : <p className={styles.muted}>{d.reviewPage.decided}</p>}</div>;

  const opts: { key: Decision; label: string; help: string }[] = [
    { key: "approved", label: u.approve, help: u.approveHelp },
    { key: "rejected", label: u.reject, help: u.rejectHelp },
    { key: "needs_correction", label: u.correct, help: u.correctHelp },
  ];
  const confirmText = decision === "approved" ? u.confirmApprove : decision === "rejected" ? u.confirmReject : u.confirmCorrect;
  const goLabel = decision === "approved" ? u.approve : decision === "rejected" ? u.reject : u.correct;

  return (
    <div className={styles.decision} role="group" aria-label={u.decisionTitle}>
      <h3>{u.decisionTitle}</h3>
      <div role="radiogroup" aria-label={d.decision} style={{ display: "grid", gap: 8 }}>
        {opts.map((o) => (
          <label key={o.key} className={styles.opt}>
            <input type="radio" name={`decision-${id}`} checked={decision === o.key} onChange={() => { setDecision(o.key); setResult(null); setConfirming(false); }} />
            <strong>{o.label}</strong><small>{o.help}</small>
          </label>
        ))}
      </div>
      <PaymentReview applicationId={id} dict={d.payment} withApproval onLoaded={setReceipts} />
      {/* A paid package fixes the category: the amount was worked out from it. */}
      {decision === "approved" && !receipt?.plan && (
        <label className={styles.field}>{d.categoryLabel}
          <select value={category} onChange={(e) => setCategory(e.target.value)}><option value="">{d.keepRequested}{requestedCategory ? ` (${cat(requestedCategory)})` : ""}</option>{CATEGORIES.map((c) => <option key={c} value={c}>{cat(c)}</option>)}</select>
        </label>
      )}
      <label className={styles.field}>{decision === "approved" ? u.reasonApprove : u.reasonReject}
        <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder={decision === "approved" ? u.reasonPlaceholderApprove : u.reasonPlaceholderReject} />
      </label>
      {decision === "approved" && <label className={styles.check}><input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} /><span>{d.paymentCheck}</span></label>}
      {confirming ? (
        <div className={styles.confirm} role="alertdialog" aria-label={u.confirmTitle}>
          <strong>{u.confirmTitle}</strong><span>{confirmText}</span>
          <div className={styles.btnRow}>
            <button type="button" className={`${styles.go} ${decision === "rejected" ? styles.danger : ""}`} disabled={busy} onClick={apply}>{busy ? d.applying : u.confirmYes}</button>
            <button type="button" className={styles.stop} disabled={busy} onClick={() => setConfirming(false)}>{u.confirmBack}</button>
          </div>
        </div>
      ) : (
        <div className={styles.btnRow}>
          <button type="button" className={`${styles.go} ${decision === "rejected" ? styles.danger : ""}`} disabled={busy} onClick={ask}><Check size={18} aria-hidden="true" />{goLabel}</button>
          {onCancel && <button type="button" className={styles.stop} onClick={onCancel}>{u.cancel}</button>}
        </div>
      )}
      {result && <p role="status" className={styles.msg} data-tone={result.tone}>{result.text}</p>}
    </div>
  );
}
