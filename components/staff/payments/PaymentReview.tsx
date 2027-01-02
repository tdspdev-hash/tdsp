"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { sendPaymentReceipt } from "@/app/actions/receipt";
import { CheckCircle2, Clock, CreditCard, FileText, User, XCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { StaffPayment } from "@/lib/data/staff";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { AdminConfirmDialog } from "../ConfirmDialog";
import { DocumentPreview } from "../DocumentPreview";
import mv from "../membership/Membership.module.css";
import st from "../Staff.module.css";
import px from "./Payments.module.css";

type PD = Dictionary["staff"]["membership"]["payment"];
type P = Dictionary["staff"]["panel"]["payments"];
export type PayFmt = { day: (iso: string) => string; kind: (r: StaffPayment) => string; tzs: (n: number) => string };

/** One receipt: status banner, member, payment facts, the receipt (opened on request) and, while it waits, verify or reject. Both decisions ask for confirmation and run review_membership_payment, which refuses the person who recorded the payment. */
export function PaymentReview({ row, p, pd, f, onClose }: { row: StaffPayment; p: P; pd: PD; f: PayFmt; onClose: () => void }) {
  const u = p.ui;
  const router = useRouter();
  const { lang } = useParams<{ lang: string }>();
  const [receipt, setReceipt] = useState<{ url: string; path: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirm, setConfirm] = useState<"verified" | "rejected" | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const [error, setError] = useState("");
  const tone = row.status === "verified" ? "ok" : row.status === "rejected" ? "bad" : "wait";
  const BIcon = row.status === "verified" ? CheckCircle2 : row.status === "rejected" ? XCircle : Clock;
  const bText = row.status === "verified" ? u.bVerified : row.status === "rejected" ? u.bRejected : u.bPending;

  async function open() {
    setMsg(null); setLoading(true);
    const supabase = createClient();
    const path = await supabase.rpc("staff_open_receipt", { p_payment: row.id });
    const signed = path.error ? null : await supabase.storage.from("payment-receipts").createSignedUrl(path.data as string, 60);
    setLoading(false);
    if (!signed?.data) return setMsg({ tone: "bad", text: pd.openFailed });
    setReceipt({ url: signed.data.signedUrl, path: path.data as string });
  }
  function ask(d: "verified" | "rejected") { setError(""); setMsg(null); setConfirm(d); }
  async function decide() {
    if (!confirm) return;
    if (confirm === "rejected" && !reason.trim()) return setError(pd.reasonRequired);
    setBusy(true); setError("");
    const { error: err } = await createClient().rpc("review_membership_payment", { p_payment: row.id, p_decision: confirm, p_reason: reason.trim() || undefined });
    setBusy(false);
    if (err) { setConfirm(null); return setMsg({ tone: "bad", text: err.message.includes("own_") ? pd.own : pd.failed }); }
    setConfirm(null); setReason("");
    let text: string = pd.statuses[confirm];
    if (confirm === "verified") text = `${text}. ${(await sendPaymentReceipt(row.id).catch(() => "failed")) === "sent" ? pd.receiptSent : pd.receiptNotSent}`;
    setMsg({ tone: "ok", text });
    router.refresh();
  }
  const fact = (k: string, v: string) => <div><dt>{k}</dt><dd>{v}</dd></div>;
  return (
    <div className={px.review}>
      <div className={px.banner} data-tone={tone}>
        <BIcon size={28} aria-hidden="true" />
        <div><strong>{bText}</strong><small>{u.submittedOn.replace("{date}", f.day(row.createdAt))}</small></div>
      </div>
      {msg && <p role="status" className={st.banner} data-tone={msg.tone}>{msg.text}</p>}
      <div className={px.cols}>
        <section className={mv.card} aria-label={u.memberInfo}>
          <h3><User size={18} aria-hidden="true" />{u.memberInfo}</h3>
          <dl className={px.facts}>{fact(u.name, row.name || "-")}{fact(u.memberId, row.memberNumber ?? pd.noNumber)}</dl>
        </section>
        <section className={mv.card} aria-label={u.payDetails}>
          <h3><CreditCard size={18} aria-hidden="true" />{u.payDetails}</h3>
          <dl className={px.facts}>
            {fact(u.payType, f.kind(row))}{fact(u.amount, f.tzs(row.amount))}{fact(u.reference, row.reference || "-")}{fact(u.payDate, row.paidOn ? f.day(row.paidOn) : "-")}{fact(u.submitted, f.day(row.createdAt))}
            {row.verifiedBy && fact(u.checkedBy, row.verifiedBy)}{row.verifiedAt && fact(u.checkedOn, f.day(row.verifiedAt))}{row.rejectReason && fact(u.rejectedFor, row.rejectReason)}
          </dl>
          {row.joining > 0 && <p className={px.note}>{pd.joiningNote}</p>}
        </section>
      </div>
      <section className={mv.card} aria-label={u.receiptTitle}>
        <h3><FileText size={18} aria-hidden="true" />{u.receiptTitle}</h3>
        {receipt ? <DocumentPreview url={receipt.url} path={receipt.path} title={u.receiptTitle} openLabel={pd.view} failedLabel={pd.openFailed} />
          : <div className={px.receiptEmpty}><p>{u.receiptNote}</p><button type="button" className={mv.act} disabled={loading} onClick={open}>{loading ? u.loadingReceipt : u.loadReceipt}</button></div>}
      </section>
      {row.status === "verified" && <p><a className={mv.act} href={`/${lang}/staff/payments/receipt/${row.id}`} download>{pd.downloadReceipt}</a></p>}
      {row.status === "submitted" ? (
        <div className={px.decide}>
          <button type="button" className={px.verify} onClick={() => ask("verified")}><CheckCircle2 size={20} aria-hidden="true" />{u.verify}</button>
          <button type="button" className={px.reject} onClick={() => ask("rejected")}><XCircle size={20} aria-hidden="true" />{u.reject}</button>
        </div>
      ) : <div className={px.decide}><button type="button" className={mv.act} onClick={onClose}>{u.close}</button></div>}

      <AdminConfirmDialog open={confirm === "verified"} title={u.verifyTitle} text={u.verifyText.replace("{amount}", f.tzs(row.amount)).replace("{name}", row.name || "-").replace("{ref}", row.reference || "-")} yes={busy ? u.saving : u.verifyYes} no={u.cancel} onYes={() => { if (!busy) void decide(); }} onNo={() => setConfirm(null)} />
      {confirm === "rejected" && (
        <dialog className={st.dialog} open ref={(d) => { if (d && !d.matches(":modal")) { d.removeAttribute("open"); d.showModal(); } }} aria-labelledby="rej-title" onCancel={(e) => { e.preventDefault(); setConfirm(null); }}>
          <h2 id="rej-title">{u.rejectTitle}</h2>
          <p>{u.rejectNote}</p>
          <label className={mv.field}><span>{u.reasonLabel}</span>
            <textarea rows={3} maxLength={500} value={reason} placeholder={u.reasonPh} aria-invalid={!!error} onChange={(e) => { setReason(e.target.value); setError(""); }} />
          </label>
          {error && <p role="alert" className={px.err}>{error}</p>}
          <div className={st.dialogActions}>
            <button type="button" className={st.btn} onClick={() => setConfirm(null)}>{u.cancel}</button>
            <button type="button" className={px.rejectSolid} disabled={busy} onClick={() => void decide()}>{busy ? u.saving : u.rejectYes}</button>
          </div>
        </dialog>
      )}
    </div>
  );
}
