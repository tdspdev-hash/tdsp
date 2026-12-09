"use client";

import { Fragment, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { sendApprovalNotice } from "@/app/actions/approval";
import { shortDate } from "@/components/member/membership/format";
import { createClient } from "@/lib/supabase/client";
import { APPLICATION_STATUSES, CATEGORIES, MEMBER_STATUSES } from "@/lib/staff/config";
import type { StaffApplication, StaffMember } from "@/lib/data/staff";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import type { Locale } from "@/lib/i18n/config";
import { PaymentReview } from "./PaymentReview";
import { PrivateDetails } from "./PrivateDetails";
import styles from "./Staff.module.css";

type Dict = Dictionary["staff"]["membership"];
type Props = { privateDict: Dictionary["staff"]["panel"]["private"]; lang: Locale; dict: Dict; tab: "applications" | "members"; applications: StaffApplication[] | null; members: StaffMember[] | null };
type Result = { tone: "ok" | "bad"; text: string } | null;

const tone = (s: string) => (s === "approved" || s === "active" ? "ok" : s === "rejected" || s === "ended" || s === "suspended" ? "bad" : "wait");

/** Maps a database error to translated text. Nothing is shown as saved unless the call succeeded. */
function failure(d: Dict, code: string | undefined, message: string | undefined): string {
  const m = message ?? "";
  if (code === "42501") return m.includes("own_") ? d.errors.ownRecord : d.errors.forbidden;
  if (m.includes("payment_not_verified")) return d.errors.paymentNotVerified;
  if (m.includes("note_required")) return d.errors.noteRequired;
  if (m.includes("reason_required")) return d.errors.reasonRequired;
  if (m.includes("not_reviewable") || m.includes("not_found")) return d.errors.notReviewable;
  if (m.includes("category")) return d.errors.category;
  if (code === "23505") return d.errors.alreadyMember;
  return d.errors.generic;
}

export function MembershipView({ lang, dict: d, tab, applications, members, privateDict }: Props) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>(null);
  const [decision, setDecision] = useState("approved");
  const [category, setCategory] = useState("");
  const [note, setNote] = useState("");
  const [paid, setPaid] = useState(false);
  const [newValue, setNewValue] = useState("");

  const list = tab === "applications" ? applications : members;
  const norm = (v: string | null | undefined) => (v ?? "").toLowerCase();
  const q = query.trim().toLowerCase();
  const rows = useMemo(() => {
    if (tab === "applications") return (applications ?? []).filter((a) => (status === "all" || a.status === status) && (!q || norm(a.fullName).includes(q) || norm(a.reference).includes(q)));
    return (members ?? []).filter((m) => (status === "all" || m.status === status) && (!q || norm(m.fullName).includes(q) || norm(m.memberNumber).includes(q)));
  }, [tab, applications, members, status, q]);

  if (list === null) return <p className={styles.empty} role="alert">{d.forbidden}</p>;
  const statuses = tab === "applications" ? APPLICATION_STATUSES : MEMBER_STATUSES;
  const label = (s: string) => (tab === "applications" ? d.appStatus[s as keyof typeof d.appStatus] : d.memberStatus[s as keyof typeof d.memberStatus]) ?? s;
  const cat = (c: string | null) => (c ? d.categories[c as keyof typeof d.categories] ?? c : d.notProvided);
  const date = (iso: string | null) => (iso ? shortDate(lang, iso) : d.notProvided);
  const filtering = status !== "all" || q !== "";

  const toggle = (id: string) => {
    setOpen(open === id ? null : id);
    setResult(null); setDecision("approved"); setCategory(""); setNote(""); setPaid(false); setNewValue("");
  };

  async function run(fn: () => PromiseLike<{ data?: unknown; error: { code?: string; message?: string } | null }>, ok: (data: unknown) => string | Promise<string>, needs: { reason?: boolean; note?: boolean; paid?: boolean }) {
    if (needs.paid && !paid) return setResult({ tone: "bad", text: d.errors.paymentRequired });
    if (needs.note && !note.trim()) return setResult({ tone: "bad", text: d.errors.noteRequired });
    if (needs.reason && !note.trim()) return setResult({ tone: "bad", text: d.errors.reasonRequired });
    setBusy(true); setResult(null);
    const { data, error } = await fn();
    if (error) {
      setBusy(false);
      return setResult({ tone: "bad", text: failure(d, error.code, error.message) });
    }
    const text = await ok(data);
    setBusy(false);
    setResult({ tone: "ok", text });
    router.refresh();
  }

  const reviewApp = (a: StaffApplication) => run(
    () => createClient().rpc("review_membership_application", { p_id: a.id, p_decision: decision, p_note: note.trim() || undefined, p_category: decision === "approved" && category ? category : undefined }),
    async (n) => {
      if (decision !== "approved") return d.doneSaved;
      // The approval is already saved; the email result is reported separately and never hides it.
      const mail = await sendApprovalNotice(a.id).catch(() => "failed" as const);
      return `${d.doneApproved.replace("{n}", String(n ?? ""))} ${mail === "sent" ? d.emailSent : d.emailNotSent}`;
    },
    { paid: decision === "approved", note: decision !== "approved" },
  );
  const changeStatus = (m: StaffMember) => run(() => createClient().rpc("admin_set_membership_status", { p_membership_id: m.membershipId, p_status: newValue, p_reason: note.trim() }), () => d.doneSaved, { reason: true });
  const changeCategory = (m: StaffMember) => run(() => createClient().rpc("admin_set_membership_category", { p_membership_id: m.membershipId, p_category: newValue, p_reason: note.trim() }), () => d.doneSaved, { reason: true });

  const panel = (id: string, label: string, body: React.ReactNode) => open === id && <div role="group" aria-label={label} className={styles.form}>{body}{result && <p role="status" className={styles.msg} data-tone={result.tone}>{result.text}</p>}<button type="button" className={styles.btn} onClick={() => toggle(id)}>{d.close}</button></div>;

  const appPanel = (a: StaffApplication) => panel(a.id, d.review, a.status !== "submitted" ? null : (
    <>
      <PaymentReview applicationId={a.id} dict={d.payment} />
      <label>{d.decision}<select value={decision} onChange={(e) => setDecision(e.target.value)}>{(["approved", "needs_correction", "rejected"] as const).map((k) => <option key={k} value={k}>{d.decisions[k]}</option>)}</select></label>
      {decision === "approved" && <label>{d.categoryLabel}<select value={category} onChange={(e) => setCategory(e.target.value)}><option value="">{d.keepRequested}{a.requestedCategory ? ` (${cat(a.requestedCategory)})` : ""}</option>{CATEGORIES.map((c) => <option key={c} value={c}>{cat(c)}</option>)}</select><small data-testid="category-hint">{d.categoryHint}</small></label>}
      <label>{d.noteLabel}<textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} /></label>
      {decision === "approved" && <label className={styles.check}><input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} /><span>{d.paymentCheck}</span></label>}
      <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} disabled={busy} onClick={() => reviewApp(a)}>{busy ? d.applying : d.apply}</button>
    </>
  ));
  const memberPanel = (m: StaffMember) => panel(m.membershipId, d.manage, (
    <>
      <PrivateDetails userId={m.userId} d={privateDict} />
      <label>{d.newStatus}<select value={tab === "members" && newValue && (MEMBER_STATUSES as readonly string[]).includes(newValue) ? newValue : ""} onChange={(e) => setNewValue(e.target.value)}><option value="" disabled>-</option>{MEMBER_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></label>
      <label>{d.reasonLabel}<textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} /></label>
      <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} disabled={busy || !newValue || !(MEMBER_STATUSES as readonly string[]).includes(newValue)} onClick={() => changeStatus(m)}>{busy ? d.applying : d.apply}</button>
      <label>{d.newCategory}<select value={(CATEGORIES as readonly string[]).includes(newValue) ? newValue : ""} onChange={(e) => setNewValue(e.target.value)}><option value="" disabled>-</option>{CATEGORIES.map((c) => <option key={c} value={c}>{cat(c)}</option>)}</select></label>
      <button type="button" className={styles.btn} disabled={busy || !(CATEGORIES as readonly string[]).includes(newValue)} onClick={() => changeCategory(m)}>{busy ? d.applying : d.apply}</button>
    </>
  ));

  const appRows = tab === "applications" ? (rows as StaffApplication[]) : [];
  const memRows = tab === "members" ? (rows as StaffMember[]) : [];
  const total = list.length;

  return (
    <>
      <form className={styles.filters} role="search" onSubmit={(e) => e.preventDefault()}>
        <label>{d.searchLabel}<input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={d.search} /></label>
        <label>{d.statusLabel}<select value={status} onChange={(e) => setStatus(e.target.value)}><option value="all">{d.all}</option>{statuses.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></label>
        {filtering && <button type="button" className={styles.btn} onClick={() => { setQuery(""); setStatus("all"); }}>{d.clear}</button>}
      </form>
      <p className={styles.summary} aria-live="polite">{d.summary.replace("{n}", String(rows.length)).replace("{total}", String(total))}</p>
      {rows.length === 0 ? <p className={styles.empty}>{tab === "applications" ? d.emptyApps : d.emptyMembers}</p> : (
        <>
          <ul className={styles.cards} aria-label={d.listLabel}>
            {appRows.map((a) => (
              <li key={a.id} className={styles.item}>
                <h3>{a.fullName || d.notProvided}</h3>
                <span className={styles.badge} data-tone={tone(a.status)}>{label(a.status)}</span>
                <dl><dt>{d.cols.ref}</dt><dd>{a.reference}</dd><dt>{d.cols.type}</dt><dd>{d.applicantTypes[a.applicantType as keyof typeof d.applicantTypes] ?? a.applicantType}</dd><dt>{d.cols.category}</dt><dd>{cat(a.requestedCategory)}</dd><dt>{d.cols.place}</dt><dd>{[a.district, a.region].filter(Boolean).join(", ") || d.notProvided}</dd><dt>{d.cols.date}</dt><dd>{date(a.createdAt)}</dd></dl>
                {a.status === "submitted" && <button type="button" className={styles.btn} aria-expanded={open === a.id} onClick={() => toggle(a.id)}>{d.review}</button>}
                {appPanel(a)}
              </li>
            ))}
            {memRows.map((m) => (
              <li key={m.membershipId} className={styles.item}>
                <h3>{m.fullName || d.notProvided}</h3>
                <span className={styles.badge} data-tone={tone(m.status)}>{label(m.status)}</span>
                <dl><dt>{d.cols.number}</dt><dd>{m.memberNumber}</dd><dt>{d.cols.category}</dt><dd>{cat(m.category)}</dd><dt>{d.cols.place}</dt><dd>{[m.district, m.region].filter(Boolean).join(", ") || d.notProvided}</dd><dt>{d.cols.until}</dt><dd>{date(m.validUntil)}</dd></dl>
                <button type="button" className={styles.btn} aria-expanded={open === m.membershipId} onClick={() => toggle(m.membershipId)}>{d.manage}</button>
                {memberPanel(m)}
              </li>
            ))}
          </ul>
          <div className={styles.tableWrap}>
            <table aria-label={d.listLabel}>
              <thead>{tab === "applications"
                ? <tr><th>{d.cols.ref}</th><th>{d.cols.name}</th><th>{d.cols.type}</th><th>{d.cols.category}</th><th>{d.cols.place}</th><th>{d.cols.date}</th><th>{d.cols.status}</th><th>{d.cols.action}</th></tr>
                : <tr><th>{d.cols.number}</th><th>{d.cols.name}</th><th>{d.cols.category}</th><th>{d.cols.place}</th><th>{d.cols.until}</th><th>{d.cols.status}</th><th>{d.cols.action}</th></tr>}</thead>
              <tbody>
                {appRows.map((a) => (
                  <Fragment key={a.id}>
                    <tr><td>{a.reference}</td><td>{a.fullName || d.notProvided}</td><td>{d.applicantTypes[a.applicantType as keyof typeof d.applicantTypes] ?? a.applicantType}</td><td>{cat(a.requestedCategory)}</td><td>{[a.district, a.region].filter(Boolean).join(", ") || d.notProvided}</td><td>{date(a.createdAt)}</td><td><span className={styles.badge} data-tone={tone(a.status)}>{label(a.status)}</span></td><td>{a.status === "submitted" && <button type="button" className={styles.btn} aria-expanded={open === a.id} onClick={() => toggle(a.id)}>{d.review}</button>}</td></tr>
                    {open === a.id && <tr><td colSpan={8}>{appPanel(a)}</td></tr>}
                  </Fragment>
                ))}
                {memRows.map((m) => (
                  <Fragment key={m.membershipId}>
                    <tr><td>{m.memberNumber}</td><td>{m.fullName || d.notProvided}</td><td>{cat(m.category)}</td><td>{[m.district, m.region].filter(Boolean).join(", ") || d.notProvided}</td><td>{date(m.validUntil)}</td><td><span className={styles.badge} data-tone={tone(m.status)}>{label(m.status)}</span></td><td><button type="button" className={styles.btn} aria-expanded={open === m.membershipId} onClick={() => toggle(m.membershipId)}>{d.manage}</button></td></tr>
                    {open === m.membershipId && <tr><td colSpan={7}>{memberPanel(m)}</td></tr>}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
