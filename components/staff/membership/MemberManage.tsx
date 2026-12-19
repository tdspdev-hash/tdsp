"use client";

import { ListSelect } from "./ListSelect";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { UserRound } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { CATEGORIES, MEMBER_STATUSES } from "@/lib/staff/config";
import type { StaffMember } from "@/lib/data/staff";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { failure, type Result } from "../MembershipView";
import { PrivateDetails } from "../PrivateDetails";
import styles from "./Membership.module.css";

type Dict = Dictionary["staff"]["membership"];
type Props = { m: StaffMember; d: Dict; privateDict: Dictionary["staff"]["panel"]["private"]; place: string; until: string; onClose: () => void };

/**
 * One form per operation. Each has its own value, reason, validation and Save button and calls its own database function,
 * so changing the status can never submit a category change (and the other way round).
 */
export function ChangeForm({ kind, m, d, current, options, label, onClose }: { kind: "status" | "category"; m: StaffMember; d: Dict; current: string | null; options: readonly string[]; label: (v: string) => string; onClose: () => void }) {
  const router = useRouter();
  const u = d.ui;
  const [value, setValue] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState<Result>(null);

  // Validation first, then one confirmation, then the database call.
  function ask() {
    if (!value) return setResult({ tone: "bad", text: u.select });
    if (value === current) return setResult({ tone: "bad", text: u.sameValue });
    if (!reason.trim()) return setResult({ tone: "bad", text: d.errors.reasonRequired });
    setResult(null); setConfirming(true);
  }

  async function save() {
    setConfirming(false);
    setBusy(true); setResult(null);
    const supabase = createClient();
    const { error } = kind === "status"
      ? await supabase.rpc("admin_set_membership_status", { p_membership_id: m.membershipId, p_status: value, p_reason: reason.trim() })
      : await supabase.rpc("admin_set_membership_category", { p_membership_id: m.membershipId, p_category: value, p_reason: reason.trim() });
    setBusy(false);
    if (error) return setResult({ tone: "bad", text: failure(d, error.code, error.message) });
    setResult({ tone: "ok", text: d.doneSaved }); setValue(""); setReason("");
    router.refresh();
  }

  return (
    <form className={styles.formGrid} onSubmit={(e) => { e.preventDefault(); ask(); }} noValidate>
      <div className={styles.current}><span>{kind === "status" ? u.currentStatus : u.currentCategory}</span><span><span className={styles.pill} data-tone={kind === "status" ? (current === "active" ? "ok" : "bad") : "grey"}>{current ? label(current) : d.notProvided}</span></span></div>
      <ListSelect label={kind === "status" ? u.newStatus : u.newCategory} value={value} placeholder={u.select} options={options.map((o) => ({ value: o, label: label(o) }))} onChange={setValue} />
      <label className={styles.field}>{u.reasonRequired}
        <textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} placeholder={kind === "status" ? u.reasonStatusPh : u.reasonCategoryPh} />
      </label>
      {result && <p role="status" className={styles.msg} data-tone={result.tone}>{result.text}</p>}
      {confirming ? (
        <div className={styles.confirm} role="alertdialog" aria-label={u.confirmTitle}>
          <strong>{u.confirmTitle}</strong>
          <span>{(kind === "status" ? u.confirmStatus : u.confirmCategory).replace("{from}", current ? label(current) : d.notProvided).replace("{to}", label(value))}</span>
          <div className={styles.btnRow} style={{ gridTemplateColumns: "1fr 1fr" }}>
            <button type="button" className={styles.go} disabled={busy} onClick={() => void save()}>{u.confirmYes}</button>
            <button type="button" className={styles.stop} onClick={() => setConfirming(false)}>{u.confirmBack}</button>
          </div>
        </div>
      ) : (
        <div className={styles.btnRow} style={{ gridTemplateColumns: "1fr 1fr" }}>
          <button type="submit" className={styles.go} disabled={busy}>{busy ? d.applying : kind === "status" ? u.updateStatus : u.updateCategory}</button>
          <button type="button" className={styles.stop} onClick={onClose}>{u.cancel}</button>
        </div>
      )}
    </form>
  );
}

export function MemberManage({ m, d, privateDict, place, until, onClose }: Props) {
  const u = d.ui;
  const [tab, setTab] = useState<"status" | "category">("status");
  const status = (v: string) => d.memberStatus[v as keyof typeof d.memberStatus] ?? v;
  const cat = (v: string) => d.categories[v as keyof typeof d.categories] ?? v;
  return (
    <>
      <div className={styles.summaryCard}>
        <div className={styles.summaryTop}>
          <span className={styles.avatar} aria-hidden="true"><UserRound size={22} /></span>
          <div><strong>{m.fullName || d.notProvided}</strong><small>{u.memberNo} {m.memberNumber}</small></div>
          <span className={styles.pill} data-tone={m.status === "active" ? "ok" : "bad"}>{status(m.status)}</span>
        </div>
        <dl className={styles.facts3}>
          <div><dt>{d.cols.category}</dt><dd>{m.category ? cat(m.category) : d.notProvided}</dd></div>
          <div><dt>{u.location}</dt><dd>{place}</dd></div>
          <div><dt>{u.validity}</dt><dd>{until}</dd></div>
        </dl>
      </div>
      <div className={styles.dtabs} role="tablist" aria-label={u.manageTabs}>
        {(["status", "category"] as const).map((k) => <button key={k} type="button" role="tab" id={`mm-tab-${k}`} aria-selected={tab === k} aria-controls={`mm-panel-${k}`} onClick={() => setTab(k)}>{k === "status" ? u.tabStatus : u.tabCategory}</button>)}
      </div>
      <div role="tabpanel" id={`mm-panel-${tab}`} aria-labelledby={`mm-tab-${tab}`}>
        {tab === "status"
          ? <ChangeForm key="status" kind="status" m={m} d={d} current={m.status} options={MEMBER_STATUSES} label={status} onClose={onClose} />
          : <ChangeForm key="category" kind="category" m={m} d={d} current={m.category} options={CATEGORIES} label={cat} onClose={onClose} />}
      </div>
      <section className={styles.card} aria-label={u.privateTitle}>
        <h3>{u.privateTitle}</h3>
        <PrivateDetails userId={m.userId} d={privateDict} />
      </section>
    </>
  );
}
