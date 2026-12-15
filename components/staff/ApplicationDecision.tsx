"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { sendApprovalNotice } from "@/app/actions/approval";
import { createClient } from "@/lib/supabase/client";
import { CATEGORIES } from "@/lib/staff/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { failure, type Result } from "./MembershipView";
import styles from "./Staff.module.css";

type Dict = Dictionary["staff"]["membership"];

/** The decision on one application (approve, ask for a correction, reject). The same database function and checks as before; only where it lives changed. */
export function ApplicationDecision({ id, requestedCategory, d, decided }: { id: string; requestedCategory: string | null; d: Dict; /** The application is no longer waiting. The message of a decision just made stays on screen. */ decided: boolean }) {
  const router = useRouter();
  const [decision, setDecision] = useState("approved");
  const [category, setCategory] = useState("");
  const [note, setNote] = useState("");
  const [paid, setPaid] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>(null);
  const cat = (c: string) => d.categories[c as keyof typeof d.categories] ?? c;

  async function apply() {
    if (decision === "approved" && !paid) return setResult({ tone: "bad", text: d.errors.paymentRequired });
    if (decision !== "approved" && !note.trim()) return setResult({ tone: "bad", text: d.errors.noteRequired });
    setBusy(true); setResult(null);
    const { data, error } = await createClient().rpc("review_membership_application", { p_id: id, p_decision: decision, p_note: note.trim() || undefined, p_category: decision === "approved" && category ? category : undefined });
    if (error) { setBusy(false); return setResult({ tone: "bad", text: failure(d, error.code, error.message) }); }
    let text = d.doneSaved;
    if (decision === "approved") {
      // The approval is already saved; the email result is reported separately and never hides it.
      const mail = await sendApprovalNotice(id).catch(() => "failed" as const);
      text = `${d.doneApproved.replace("{n}", String(data ?? ""))} ${mail === "sent" ? d.emailSent : d.emailNotSent}`;
    }
    setBusy(false); setResult({ tone: "ok", text });
    router.refresh();
  }

  if (decided) return <div role="group" aria-label={d.review}>{result ? <p role="status" className={styles.msg} data-tone={result.tone}>{result.text}</p> : <p>{d.reviewPage.decided}</p>}</div>;
  return (
    <div className={styles.form} role="group" aria-label={d.review}>
      <label>{d.decision}<select value={decision} onChange={(e) => setDecision(e.target.value)}>{(["approved", "needs_correction", "rejected"] as const).map((k) => <option key={k} value={k}>{d.decisions[k]}</option>)}</select></label>
      {decision === "approved" && <label>{d.categoryLabel}<select value={category} onChange={(e) => setCategory(e.target.value)}><option value="">{d.keepRequested}{requestedCategory ? ` (${cat(requestedCategory)})` : ""}</option>{CATEGORIES.map((c) => <option key={c} value={c}>{cat(c)}</option>)}</select></label>}
      <label>{d.noteLabel}<textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} /></label>
      {decision === "approved" && <label className={styles.check}><input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} /><span>{d.paymentCheck}</span></label>}
      <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} disabled={busy} onClick={apply}>{busy ? d.applying : d.apply}</button>
      {result && <p role="status" className={styles.msg} data-tone={result.tone}>{result.text}</p>}
    </div>
  );
}
