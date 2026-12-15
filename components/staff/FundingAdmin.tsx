"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { FundUseData, FundingPayment, FundingProject } from "@/lib/data/staff";
import { formatDay, formatTzs } from "@/lib/funding/format";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import type { Locale } from "@/lib/i18n/config";
import { AdminConfirmDialog } from "./ConfirmDialog";
import { AdminDataTable, type DataLabels } from "./DataTable";
import { FundUsePanel } from "./FundUsePanel";
import styles from "./Staff.module.css";

type Dict = Dictionary["staff"]["panel"]["funding"];
type Common = Dictionary["staff"]["panel"]["confirm"];
type Message = { tone: "ok" | "bad"; text: string } | null;
const STATES = ["active", "paused", "closed"] as const;
const CHANNELS = ["bank", "mobile_money", "in_person", "other"] as const;
const today = () => new Date().toISOString().slice(0, 10);
const digits = (v: string) => v.replace(/[,\s]/g, "");

/** Target, deadline and state of one project. Saved through staff_set_project_funding (funding.manage). */
function SettingsForm({ row, d }: { row: FundingProject; d: Dict }) {
  const router = useRouter();
  const [target, setTarget] = useState(row.target === null ? "" : String(row.target));
  const [deadline, setDeadline] = useState(row.deadline ?? "");
  const [state, setState] = useState<FundingProject["state"]>(row.state);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = digits(target);
    if (raw !== "" && !/^[1-9]\d{0,12}$/.test(raw)) return setMessage({ tone: "bad", text: d.badTarget });
    setBusy(true);
    setMessage(null);
    const { error } = await createClient().rpc("staff_set_project_funding", { p_project: row.id, p_target: raw === "" ? null : Number(raw), p_deadline: deadline || null, p_state: state });
    setBusy(false);
    setMessage(error ? { tone: "bad", text: d.failed } : { tone: "ok", text: d.settingsSaved });
    if (!error) router.refresh();
  };
  return (
    <form className={styles.form} onSubmit={save} noValidate aria-label={d.settingsTitle}>
      <h3>{d.settingsTitle}</h3>
      <label>{d.target}<input inputMode="numeric" value={target} onChange={(e) => setTarget(e.target.value)} aria-describedby={`t-${row.id}`} /></label>
      <p id={`t-${row.id}`} className={styles.hint}>{d.targetHint}</p>
      <label>{d.deadline}<input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} /></label>
      <label>{d.stateLabel}<select value={state} onChange={(e) => setState(e.target.value as FundingProject["state"])}>{STATES.map((v) => <option key={v} value={v}>{d.state[v]}</option>)}</select></label>
      <button type="submit" className={`${styles.btn} ${styles.btnPrimary}`} disabled={busy}>{d.saveSettings}</button>
      {message && <p role="status" className={styles.msg} data-tone={message.tone}>{message.text}</p>}
    </form>
  );
}

/** Records money that has already arrived. It starts as "waiting to be checked" and counts for nothing until a different person verifies it. */
function RecordForm({ row, d }: { row: FundingProject; d: Dict }) {
  const router = useRouter();
  const [donor, setDonor] = useState("");
  const [amount, setAmount] = useState("");
  const [channel, setChannel] = useState<(typeof CHANNELS)[number]>("bank");
  const [reference, setReference] = useState("");
  const [receivedOn, setReceivedOn] = useState(today());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  if (row.publication === "draft") return <p className={styles.empty}>{d.notPublished}</p>;
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = digits(amount);
    if (!donor.trim()) return setMessage({ tone: "bad", text: d.missingDonor });
    if (!/^[1-9]\d{0,12}$/.test(raw)) return setMessage({ tone: "bad", text: d.badAmount });
    if (!receivedOn || receivedOn > today()) return setMessage({ tone: "bad", text: d.badDate });
    setBusy(true);
    setMessage(null);
    const { error } = await createClient().rpc("staff_record_project_contribution", { p_project: row.id, p_donor_name: donor.trim(), p_show_publicly: false, p_amount: Number(raw), p_channel: channel, p_reference: reference.trim() || null, p_received_on: receivedOn });
    setBusy(false);
    setMessage(error ? { tone: "bad", text: d.failed } : { tone: "ok", text: d.recorded });
    if (!error) { setDonor(""); setAmount(""); setReference(""); router.refresh(); }
  };
  return (
    <form className={styles.form} onSubmit={save} noValidate aria-label={d.recordTitle}>
      <h3>{d.recordTitle}</h3>
      <label>{d.donor}<input value={donor} maxLength={200} onChange={(e) => setDonor(e.target.value)} aria-describedby={`d-${row.id}`} /></label>
      <p id={`d-${row.id}`} className={styles.hint}>{d.donorHint}</p>
      <label>{d.amount}<input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
      <label>{d.channel}<select value={channel} onChange={(e) => setChannel(e.target.value as (typeof CHANNELS)[number])}>{CHANNELS.map((v) => <option key={v} value={v}>{d.channels[v]}</option>)}</select></label>
      <label>{d.reference}<input value={reference} maxLength={100} onChange={(e) => setReference(e.target.value)} /></label>
      <label>{d.receivedOn}<input type="date" value={receivedOn} max={today()} onChange={(e) => setReceivedOn(e.target.value)} /></label>
      <button type="submit" className={`${styles.btn} ${styles.btnPrimary}`} disabled={busy}>{d.record}</button>
      {message && <p role="status" className={styles.msg} data-tone={message.tone}>{message.text}</p>}
    </form>
  );
}

/** Verify, reject or reverse one payment through staff_decide_project_payment (funding.verify). The person who recorded it cannot verify or reject it. */
function DecideForm({ row, d, c, me }: { row: FundingPayment; d: Dict; c: Common; me: string }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const own = row.recordedBy === me;
  const run = async (decision: "verified" | "rejected" | "reversed") => {
    setAsking(false);
    if (decision !== "verified" && !note.trim()) return setMessage({ tone: "bad", text: d.needReason });
    setBusy(true);
    setMessage(null);
    const { error } = await createClient().rpc("staff_decide_project_payment", { p_payment: row.id, p_decision: decision, p_note: note.trim() || null });
    setBusy(false);
    setMessage(error ? { tone: "bad", text: d.failed } : { tone: "ok", text: d.decided });
    if (!error) { setNote(""); router.refresh(); }
  };
  if (row.status === "rejected" || row.status === "reversed") return row.note ? <p className={styles.hint}>{row.note}</p> : null;
  return (
    <div className={styles.form}>
      {row.reference && <p className={styles.hint}>{row.reference}</p>}
      {row.status === "pending_verification" && own && <p className={styles.hint} data-testid="own-record">{d.ownRecord}</p>}
      <label>{d.reason}<input value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} /></label>
      {row.status === "pending_verification" && (
        <>
          <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} disabled={busy || own} onClick={() => setAsking(true)}>{d.verify}</button>
          <button type="button" className={styles.btn} disabled={busy || own} onClick={() => void run("rejected")}>{d.reject}</button>
        </>
      )}
      {row.status === "verified" && <button type="button" className={styles.btn} disabled={busy} onClick={() => void run("reversed")}>{d.reverse}</button>}
      {message && <p role="status" className={styles.msg} data-tone={message.tone}>{message.text}</p>}
      <AdminConfirmDialog open={asking} title={d.confirmTitle} text={d.confirmText} yes={c.yes} no={c.no} onYes={() => void run("verified")} onNo={() => setAsking(false)} />
    </div>
  );
}

export function FundingAdmin({ lang, d, c, labels, projects, payments, uses, me }: { lang: Locale; d: Dict; c: Common; labels: DataLabels; projects: FundingProject[]; payments: FundingPayment[]; uses: FundUseData; me: string }) {
  const title = (p: FundingProject) => (lang === "sw" ? p.titleSw : p.titleEn);
  const nameOf = (id: string) => { const p = projects.find((x) => x.id === id); return p ? title(p) : "-"; };
  const money = (n: number | null) => (n === null ? "-" : formatTzs(n));
  const projectColumns = (["project", "target", "verified", "pending", "remaining"] as const).map((key) => ({ key, label: d.cols[key] }));
  const projectRows = projects.map((p) => ({
    id: p.id,
    filter: p.target === null ? "none" : p.state,
    status: { label: p.target === null ? d.state.none : d.state[p.state], tone: (p.target === null ? "wait" : p.state === "active" ? "ok" : "bad") as "ok" | "bad" | "wait" },
    cells: { project: title(p), target: money(p.target), verified: formatTzs(p.verified), pending: formatTzs(p.pending), remaining: money(p.remaining) },
  }));
  const payColumns = (["donor", "project", "amount", "channel", "date"] as const).map((key) => ({ key, label: d.payCols[key] }));
  const payRows = payments.map((x) => ({
    id: x.id,
    filter: x.status,
    status: { label: d.status[x.status], tone: (x.status === "verified" ? "ok" : x.status === "pending_verification" ? "wait" : "bad") as "ok" | "bad" | "wait" },
    cells: { donor: x.donor, project: nameOf(x.projectId), amount: formatTzs(x.amount), channel: d.channels[x.channel as keyof Dict["channels"]] ?? x.channel, date: formatDay(x.receivedOn, lang) },
  }));
  return (
    <>
      <p className={styles.notice}>{d.note}</p>
      <section className={styles.section} aria-labelledby="fund-projects">
        <h2 id="fund-projects">{d.projectsTitle}</h2>
        {projects.length === 0 ? <p className={styles.empty}>{d.noProjects}</p> : (
          <AdminDataTable columns={projectColumns} rows={projectRows} labels={labels} pageSize={8}
            filters={[{ value: "none", label: d.state.none }, ...STATES.map((v) => ({ value: v, label: d.state[v] }))]}
            renderActions={(id) => { const row = projects.find((p) => p.id === id)!; return <><SettingsForm row={row} d={d} /><RecordForm row={row} d={d} /><FundUsePanel lang={lang} project={row} meta={uses.projects[row.id]} lines={uses.lines} d={d.use} c={c} /></>; }} />
        )}
      </section>
      <section className={styles.section} aria-labelledby="fund-payments">
        <h2 id="fund-payments">{d.paymentsTitle}</h2>
        {payments.length === 0 ? <p className={styles.empty}>{d.noPayments}</p> : (
          <AdminDataTable columns={payColumns} rows={payRows} labels={labels} pageSize={8}
            filters={(["pending_verification", "verified", "rejected", "reversed"] as const).map((v) => ({ value: v, label: d.status[v] }))}
            renderActions={(id) => <DecideForm row={payments.find((x) => x.id === id)!} d={d} c={c} me={me} />} />
        )}
      </section>
    </>
  );
}
