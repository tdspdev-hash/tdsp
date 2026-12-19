"use client";

import { useState } from "react";
import { Calendar, CheckCircle2, ChevronLeft, ChevronRight, Clock, Coins, FileCheck2, Info, Layers, Plus, Receipt, Search, Sprout, Wallet, Zap, PieChart } from "lucide-react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { FundUseData, FundingPayment, FundingProject } from "@/lib/data/staff";
import { formatDay, formatTzs } from "@/lib/funding/format";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import type { Locale } from "@/lib/i18n/config";
import { AdminConfirmDialog } from "./ConfirmDialog";
import { DashboardStatCard } from "./dashboard/DashboardStatCard";
import { ListSelect } from "./membership/ListSelect";
import { Sheet } from "./membership/Sheet";
import mv from "./membership/Membership.module.css";
import ag from "./agents/Agents.module.css";
import fx from "./funding/Funding.module.css";
import type { DataLabels } from "./DataTable";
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
function RecordForm({ projects, initial, lang, d, onDone, onCancel }: { projects: FundingProject[]; initial: string; lang: Locale; d: Dict; onDone: () => void; onCancel: () => void }) {
  const u = d.ui;
  const router = useRouter();
  const [project, setProject] = useState(initial);
  const [donor, setDonor] = useState("");
  const [amount, setAmount] = useState("");
  const [channel, setChannel] = useState<string>("");
  const [reference, setReference] = useState("");
  const [receivedOn, setReceivedOn] = useState(today());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const options = projects.filter((x) => x.publication !== "draft").map((x) => ({ value: x.id, label: lang === "sw" ? x.titleSw : x.titleEn }));
  if (options.length === 0) return <p className={styles.empty}>{u.noProjectsPublished}</p>;
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = digits(amount);
    if (!project) return setMessage({ tone: "bad", text: u.selectProject });
    if (!/^[1-9]\d{0,12}$/.test(raw)) return setMessage({ tone: "bad", text: d.badAmount });
    if (!channel) return setMessage({ tone: "bad", text: u.selectChannel });
    if (!receivedOn || receivedOn > today()) return setMessage({ tone: "bad", text: d.badDate });
    if (!donor.trim()) return setMessage({ tone: "bad", text: d.missingDonor });
    setBusy(true);
    setMessage(null);
    const { error } = await createClient().rpc("staff_record_project_contribution", { p_project: project, p_donor_name: donor.trim(), p_show_publicly: false, p_amount: Number(raw), p_channel: channel, p_reference: reference.trim() || null, p_received_on: receivedOn });
    setBusy(false);
    if (error) return setMessage({ tone: "bad", text: d.failed });
    setMessage({ tone: "ok", text: d.recorded });
    router.refresh();
    setTimeout(onDone, 900);
  };
  return (
    <form className={fx.form} onSubmit={save} noValidate aria-label={d.recordTitle}>
      <div className={fx.grid3}>
        <ListSelect label={`${u.lblProject} *`} value={project} options={options} placeholder={u.selectProject} onChange={setProject} />
        <label className={mv.field}><span>{d.amount} *</span><input inputMode="numeric" value={amount} placeholder={u.enterAmount} onChange={(e) => setAmount(e.target.value)} /></label>
        <ListSelect label={`${u.lblChannel} *`} value={channel} options={CHANNELS.map((v) => ({ value: v, label: d.channels[v] }))} placeholder={u.selectChannel} onChange={setChannel} />
      </div>
      <div className={fx.grid2}>
        <label className={mv.field}><span>{u.fDate} *</span><input type="date" value={receivedOn} max={today()} onChange={(e) => setReceivedOn(e.target.value)} /></label>
        <label className={mv.field}><span>{u.donorHint} *</span><input value={donor} maxLength={200} placeholder={u.enterDonor} onChange={(e) => setDonor(e.target.value)} /></label>
      </div>
      <label className={mv.field}><span>{d.reference}</span><input value={reference} maxLength={100} placeholder={u.refPh} onChange={(e) => setReference(e.target.value)} /></label>
      <p className={fx.hint}>{d.donorHint}</p>
      {message && <p role="status" className={styles.msg} data-tone={message.tone}>{message.text}</p>}
      <div className={fx.btns}>
        <button type="button" className={mv.act} onClick={onCancel}>{u.cancel}</button>
        <button type="submit" className={`${mv.act} ${mv.primary}`} disabled={busy}>{u.recordBtn}</button>
      </div>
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

export function FundingAdmin({ lang, d, c, projects, payments, uses, me }: { lang: Locale; d: Dict; c: Common; labels: DataLabels; projects: FundingProject[]; payments: FundingPayment[]; uses: FundUseData; me: string }) {
  const u = d.ui;
  const title = (p: FundingProject) => (lang === "sw" ? p.titleSw : p.titleEn);
  const nameOf = (id: string) => { const p = projects.find((x) => x.id === id); return p ? title(p) : "-"; };
  const money = (n: number | null) => (n === null ? "-" : formatTzs(n));
  const pct = (p: FundingProject) => (p.target && p.target > 0 ? Math.min(100, Math.max(0, Math.round((p.verified / p.target) * 100))) : null);
  const left = (p: FundingProject) => (p.target === null ? null : Math.max(p.target - p.verified, 0));
  const sum = (f: (p: FundingProject) => number) => projects.reduce((t, p) => t + f(p), 0);
  const targets = sum((p) => p.target ?? 0), verifiedTotal = sum((p) => p.verified), pendingTotal = sum((p) => p.pending);
  const pendingCount = payments.filter((x) => x.status === "pending_verification").length;
  const openN = projects.filter((p) => p.state === "active").length, closedN = projects.filter((p) => p.state === "closed").length;
  const usedTotal = uses.lines.reduce((t, l) => t + l.amount, 0);
  const note = (n: number, k: "nProjects" | "nPayments") => u[k].replace("{n}", String(n));
  const stTone = (p: FundingProject) => (p.target === null ? "wait" : p.state === "active" ? "ok" : "bad");
  const stLabel = (p: FundingProject) => (p.target === null ? d.state.none : d.state[p.state]);
  const payTone = (x: FundingPayment) => (x.status === "verified" ? "ok" : x.status === "pending_verification" ? "wait" : "bad");
  const bar = (v: number | null) => <div className={mv.capTrack} role="img" aria-label={v === null ? u.noTarget : `${v}%`}><div className={mv.capFill} style={{ width: `${v ?? 0}%` }} /></div>;

  // Projects
  const [pTab, setPTab] = useState<"all" | "active" | "closed">("all");
  const [pq, setPq] = useState("");
  const pList = projects.filter((p) => (pTab === "all" || p.state === pTab) && (!pq.trim() || title(p).toLowerCase().includes(pq.trim().toLowerCase())));
  // Payments
  const [q, setQ] = useState(""), [fp, setFp] = useState("all"), [fs, setFs] = useState("all"), [fc, setFc] = useState("all"), [from, setFrom] = useState(""), [to, setTo] = useState("");
  const [size, setSize] = useState(8), [page, setPage] = useState(0);
  const payList = payments.filter((x) => (fp === "all" || x.projectId === fp) && (fs === "all" || x.status === fs) && (fc === "all" || x.channel === fc) && (!from || x.receivedOn >= from) && (!to || x.receivedOn <= to)
    && (!q.trim() || [x.donor, nameOf(x.projectId), x.reference ?? ""].some((v) => v.toLowerCase().includes(q.trim().toLowerCase()))));
  const filtering = q !== "" || fp !== "all" || fs !== "all" || fc !== "all" || from !== "" || to !== "";
  const pages = Math.max(1, Math.ceil(payList.length / size)), cur = Math.min(page, pages - 1), slice = payList.slice(cur * size, cur * size + size);
  const resetPay = () => { setQ(""); setFp("all"); setFs("all"); setFc("all"); setFrom(""); setTo(""); setPage(0); };
  // Dialogs
  const [projectId, setProjectId] = useState<string | null>(null);
  const [tab, setTab] = useState<"overview" | "payments" | "use">("overview");
  const [payId, setPayId] = useState<string | null>(null);
  const [rec, setRec] = useState<{ project: string } | null>(null);
  const [fundPick, setFundPick] = useState<string | null | "ask">(null);
  const proj = projects.find((x) => x.id === projectId) ?? null;
  const pay = payments.find((x) => x.id === payId) ?? null;
  const openProject = (id: string, t: "overview" | "payments" | "use" = "overview") => { setTab(t); setProjectId(id); };
  const showWaiting = () => { setFs("pending_verification"); setPage(0); document.getElementById("fund-payments")?.scrollIntoView({ behavior: "smooth", block: "start" }); };
  const projOptions = [{ value: "all", label: u.allProjects }, ...projects.map((x) => ({ value: x.id, label: title(x) }))];
  const statusOptions = [{ value: "all", label: u.allStatus }, ...(["pending_verification", "verified", "rejected", "reversed"] as const).map((v) => ({ value: v, label: d.status[v] }))];
  const channelOptions = [{ value: "all", label: u.allChannels }, ...CHANNELS.map((v) => ({ value: v, label: d.channels[v] }))];
  const firstOpen = projects.find((x) => x.publication !== "draft")?.id ?? "";
  const projectPayments = proj ? payments.filter((x) => x.projectId === proj.id) : [];
  const usedBy = (id: string) => uses.lines.filter((l) => l.projectId === id).reduce((t, l) => t + l.amount, 0);

  const actions = [
    { key: "r", Icon: Plus, t: u.aRecord, x: u.aRecordX, on: () => setRec({ project: firstOpen }) },
    { key: "v", Icon: FileCheck2, t: u.aVerify, x: u.aVerifyX, on: showWaiting },
    { key: "f", Icon: PieChart, t: u.aFund, x: u.aFundX, on: () => setFundPick("ask") },
  ];

  return (
    <>
      <div className={fx.topAction}>
        <button type="button" className={`${mv.act} ${mv.primary}`} onClick={() => setRec({ project: firstOpen })}><Plus size={18} aria-hidden="true" />{u.recordNew}</button>
      </div>
      <ul className={fx.kpis} aria-label={u.kpiLabel}>
        <li><DashboardStatCard Icon={Coins} tone="green" label={u.kTarget} value={formatTzs(targets)} note={note(projects.length, "nProjects")} /></li>
        <li><DashboardStatCard Icon={CheckCircle2} tone="green" label={u.kVerified} value={formatTzs(verifiedTotal)} note={targets > 0 ? u.ofTarget.replace("{pct}", String(Math.round((verifiedTotal / targets) * 100))) : undefined} /></li>
        <li><DashboardStatCard Icon={Clock} tone="gold" label={u.kPending} value={formatTzs(pendingTotal)} note={note(pendingCount, "nPayments")} /></li>
        <li><DashboardStatCard Icon={Layers} tone="blue" label={u.kOpen} value={String(openN)} note={`${closedN} ${u.tabClosed.toLowerCase()}`} /></li>
      </ul>
      <p className={styles.notice}><Info size={16} aria-hidden="true" style={{ verticalAlign: "-3px", marginRight: 6 }} />{d.note}</p>
      {pendingCount > 0 && <p className={styles.notice} role="status"><strong>{u.attentionTitle}.</strong> {u.attentionText.replace("{n}", String(pendingCount))}</p>}

      <div className={fx.layout}>
        <div className={fx.main}>
          <section className={fx.panel} aria-labelledby="fund-projects">
            <div className={fx.panelHead}>
              <span className={fx.panelIcon} aria-hidden="true"><Layers size={24} /></span>
              <div><h2 id="fund-projects">{d.projectsTitle}</h2><p>{u.projectsSub}</p></div>
            </div>
            {projects.length === 0 ? <p className={styles.empty}>{d.noProjects}</p> : (
              <>
                <div className={ag.tabs} role="group" aria-label={d.projectsTitle}>
                  {([["all", u.tabAll, projects.length], ["active", u.tabOpen, openN], ["closed", u.tabClosed, closedN]] as const).map(([k, l, n]) => <button key={k} type="button" aria-pressed={pTab === k} onClick={() => setPTab(k)}>{l} ({n})</button>)}
                </div>
                <label className={fx.sbox} style={{ marginBottom: 12 }}><span className={styles.srOnly}>{u.searchProject}</span><Search size={18} aria-hidden="true" /><input type="search" value={pq} placeholder={u.searchProject} onChange={(e) => setPq(e.target.value)} /></label>
                {pList.length === 0 ? <div className={mv.empty}><strong>{u.noMatch}</strong></div> : (
                  <>
                    <div className={mv.tableCard}>
                      <table className={mv.table} aria-label={d.projectsTitle}>
                        <thead><tr><th scope="col">{d.cols.project}</th><th scope="col">{d.cols.target}</th><th scope="col">{u.colVerified}</th><th scope="col">{u.colProgress}</th><th scope="col">{u.colRemaining}</th><th scope="col">{u.colStatus}</th><th scope="col">{u.colActions}</th></tr></thead>
                        <tbody>{pList.map((p) => (
                          <tr key={p.id}>
                            <td><div className={mv.who}><span className={mv.avatar} aria-hidden="true"><Sprout size={18} /></span><strong>{title(p)}</strong></div></td>
                            <td style={{ whiteSpace: "nowrap" }}>{money(p.target)}</td>
                            <td style={{ whiteSpace: "nowrap" }}>{formatTzs(p.verified)}</td>
                            <td><div className={ag.pctCell}><span>{pct(p) === null ? "-" : `${pct(p)}%`}</span>{bar(pct(p))}</div></td>
                            <td style={{ whiteSpace: "nowrap" }}>{money(left(p))}</td>
                            <td><span className={mv.pill} data-tone={stTone(p)}>{stLabel(p)}</span></td>
                            <td><div className={mv.actions}><button type="button" className={`${mv.act} ${mv.primary}`} onClick={() => openProject(p.id)}>{u.open}</button></div></td>
                          </tr>
                        ))}</tbody>
                      </table>
                    </div>
                    <ul className={mv.records} aria-label={d.projectsTitle}>{pList.map((p) => (
                      <li key={p.id} className={mv.record}>
                        <button type="button" className={ag.cardLink} onClick={() => openProject(p.id)} aria-label={`${u.open}: ${title(p)}`}>
                          <span className={ag.cardTop}><span className={mv.avatar} aria-hidden="true"><Sprout size={18} /></span><span><strong>{title(p)}</strong></span><span className={mv.pill} data-tone={stTone(p)}>{stLabel(p)}</span><ChevronRight className={ag.chev} size={20} aria-hidden="true" /></span>
                          <span className={ag.capLine}><span>{formatTzs(p.verified)} / {money(p.target)}</span><span>{pct(p) === null ? "-" : `${pct(p)}%`}</span></span>
                          {bar(pct(p))}
                        </button>
                      </li>
                    ))}</ul>
                  </>
                )}
              </>
            )}
          </section>

          <section className={fx.panel} aria-labelledby="fund-payments" id="fund-payments">
            <div className={fx.panelHead}>
              <span className={fx.panelIcon} aria-hidden="true"><Receipt size={24} /></span>
              <div><h2>{d.paymentsTitle}</h2><p>{u.paySub}</p></div>
            </div>
            {payments.length === 0 ? <p className={styles.empty}>{d.noPayments}</p> : (
              <>
                <div className={fx.filters} role="search" aria-label={d.paymentsTitle}>
                  <label className={`${fx.sbox} ${fx.wide}`}><span className={styles.srOnly}>{u.searchPay}</span><Search size={18} aria-hidden="true" /><input type="search" value={q} placeholder={u.searchPay} onChange={(e) => { setQ(e.target.value); setPage(0); }} /></label>
                  <ListSelect label={u.lblProject} value={fp} options={projOptions} placeholder={u.allProjects} onChange={(v) => { setFp(v); setPage(0); }} />
                  <ListSelect label={u.lblStatus} value={fs} options={statusOptions} placeholder={u.allStatus} onChange={(v) => { setFs(v); setPage(0); }} />
                  <ListSelect label={u.lblChannel} value={fc} options={channelOptions} placeholder={u.allChannels} onChange={(v) => { setFc(v); setPage(0); }} />
                  <label className={mv.field}><span><Calendar size={14} aria-hidden="true" style={{ verticalAlign: "-2px" }} /> {u.fromDate}</span><input type="date" value={from} max={to || undefined} onChange={(e) => { setFrom(e.target.value); setPage(0); }} /></label>
                  <label className={mv.field}><span><Calendar size={14} aria-hidden="true" style={{ verticalAlign: "-2px" }} /> {u.toDate}</span><input type="date" value={to} min={from || undefined} onChange={(e) => { setTo(e.target.value); setPage(0); }} /></label>
                  {filtering && <button type="button" className={mv.act} onClick={resetPay}>{u.reset}</button>}
                </div>
                <p className={mv.summary} aria-live="polite">{payList.length === 0 ? u.showing.replace("{from}", "0").replace("{to}", "0").replace("{total}", "0") : u.showing.replace("{from}", String(cur * size + 1)).replace("{to}", String(cur * size + slice.length)).replace("{total}", String(payList.length))}</p>
                {payList.length === 0 ? <div className={mv.empty}><strong>{u.noMatch}</strong></div> : (
                  <>
                    <div className={mv.tableCard}>
                      <table className={mv.table} aria-label={d.paymentsTitle}>
                        <thead><tr><th scope="col">{d.payCols.donor}</th><th scope="col">{d.payCols.project}</th><th scope="col">{d.payCols.amount}</th><th scope="col">{d.payCols.channel}</th><th scope="col">{d.payCols.date}</th><th scope="col">{u.colStatus}</th><th scope="col">{u.colActions}</th></tr></thead>
                        <tbody>{slice.map((x) => (
                          <tr key={x.id}>
                            <td><div className={mv.who}><span className={ag.initials} aria-hidden="true">{(x.donor || "?").trim().slice(0, 1).toUpperCase()}</span><strong>{x.donor}</strong></div></td>
                            <td>{nameOf(x.projectId)}</td>
                            <td style={{ whiteSpace: "nowrap", fontWeight: 800 }}>{formatTzs(x.amount)}</td>
                            <td>{d.channels[x.channel as keyof Dict["channels"]] ?? x.channel}</td>
                            <td style={{ whiteSpace: "nowrap" }}>{formatDay(x.receivedOn, lang)}</td>
                            <td><span className={mv.pill} data-tone={payTone(x)}>{d.status[x.status]}</span></td>
                            <td><div className={mv.actions}><button type="button" className={`${mv.act} ${x.status === "pending_verification" ? mv.primary : ""}`} onClick={() => setPayId(x.id)}>{u.open}</button></div></td>
                          </tr>
                        ))}</tbody>
                      </table>
                    </div>
                    <ul className={mv.records} aria-label={d.paymentsTitle}>{slice.map((x) => (
                      <li key={x.id} className={mv.record}>
                        <div className={ag.cardTop}><span className={ag.initials} aria-hidden="true">{(x.donor || "?").trim().slice(0, 1).toUpperCase()}</span><span><strong>{x.donor}</strong><small className={fx.sub}>{nameOf(x.projectId)}</small></span><span className={mv.pill} data-tone={payTone(x)}>{d.status[x.status]}</span></div>
                        <ul className={mv.meta}><li><Wallet size={16} aria-hidden="true" /><b>{formatTzs(x.amount)}</b></li><li><Receipt size={16} aria-hidden="true" />{d.channels[x.channel as keyof Dict["channels"]] ?? x.channel}</li><li><Calendar size={16} aria-hidden="true" />{formatDay(x.receivedOn, lang)}</li></ul>
                        <button type="button" className={`${mv.act} ${x.status === "pending_verification" ? mv.primary : ""}`} onClick={() => setPayId(x.id)}>{u.open}</button>
                      </li>
                    ))}</ul>
                    <div className={mv.pager}>
                      <label style={{ display: "flex", alignItems: "center", gap: 8 }}>{u.rows}<select value={size} onChange={(e) => { setSize(Number(e.target.value)); setPage(0); }}>{[8, 16, 32].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
                      <div>
                        <button type="button" aria-label={u.prev} disabled={cur === 0} onClick={() => setPage(cur - 1)}><ChevronLeft size={18} aria-hidden="true" /></button>
                        <span className={mv.current}>{cur + 1}</span>
                        <button type="button" aria-label={u.next} disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)}><ChevronRight size={18} aria-hidden="true" /></button>
                      </div>
                    </div>
                  </>
                )}
              </>
            )}
          </section>
        </div>

        <aside className={fx.side}>
          <section className={fx.panel} aria-label={u.actionsTitle}>
            <div className={fx.panelHead}><Zap size={20} aria-hidden="true" color="var(--color-brand)" /><h2>{u.actionsTitle}</h2></div>
            <ul className={fx.actionList}>{actions.map(({ key, Icon, t, x, on }) => (
              <li key={key}><button type="button" onClick={on}><span className={fx.aIcon} aria-hidden="true"><Icon size={20} /></span><span><strong>{t}</strong><small>{x}</small></span><ChevronRight size={18} aria-hidden="true" /></button></li>
            ))}</ul>
          </section>
          <section className={fx.panel} aria-label={u.summaryTitle}>
            <div className={fx.panelHead}><PieChart size={20} aria-hidden="true" color="var(--color-brand)" /><h2>{u.summaryTitle}</h2></div>
            <dl className={fx.sum}>
              <div><dt>{u.sVerified}</dt><dd>{formatTzs(verifiedTotal)}</dd></div>
              <div><dt>{u.sUsed}</dt><dd>{formatTzs(usedTotal)}</dd></div>
              <div data-hi="true"><dt>{u.sBalance}</dt><dd>{formatTzs(Math.max(verifiedTotal - usedTotal, 0))}</dd></div>
            </dl>
          </section>
          <section className={fx.panel} aria-label={u.howTitle}>
            <div className={fx.panelHead}><Info size={20} aria-hidden="true" color="var(--color-brand)" /><h2>{u.howTitle}</h2></div>
            <ol className={fx.timeline}>{([[u.h1t, u.h1x], [u.h2t, u.h2x], [u.h3t, u.h3x], [u.h4t, u.h4x]] as const).map(([t, x], i) => <li key={t}><span aria-hidden="true">{i + 1}</span><div><strong>{t}</strong><small>{x}</small></div></li>)}</ol>
          </section>
        </aside>
      </div>

      <Sheet open={proj !== null} wide title={proj ? title(proj) : ""} subtitle={proj ? stLabel(proj) : undefined} closeLabel={u.close} onClose={() => setProjectId(null)}>
        {proj && (
          <div className={fx.detail}>
            <div className={ag.tabs} role="tablist" aria-label={title(proj)}>
              {([["overview", u.tabOverview], ["payments", `${u.tabPayments} (${projectPayments.length})`], ["use", `${u.tabFundUse} (${uses.lines.filter((l) => l.projectId === proj.id).length})`]] as const).map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>)}
            </div>
            {tab === "overview" && (
              <>
                <section className={mv.card}>
                  <h3>{u.progressTitle}</h3>
                  <div className={ag.capLine}><span>{proj.target === null ? formatTzs(proj.verified) : u.ofTargetLine.replace("{v}", formatTzs(proj.verified)).replace("{t}", formatTzs(proj.target))}</span><span>{pct(proj) === null ? "-" : `${pct(proj)}%`}</span></div>
                  {bar(pct(proj))}
                </section>
                <ul className={fx.facts3}>
                  <li><small>{u.tTarget}</small><strong>{proj.target === null ? u.noTarget : formatTzs(proj.target)}</strong></li>
                  <li><small>{u.tVerified}</small><strong>{formatTzs(proj.verified)}</strong></li>
                  <li><small>{u.tPending}</small><strong>{formatTzs(proj.pending)}</strong></li>
                  <li><small>{u.tRemaining}</small><strong>{money(left(proj))}</strong></li>
                </ul>
                <div className={`${mv.btnRow}`}><button type="button" className={`${mv.act} ${mv.primary}`} onClick={() => { setProjectId(null); setRec({ project: proj.id }); }}><Plus size={16} aria-hidden="true" />{u.aRecord}</button></div>
                <SettingsForm row={proj} d={d} />
              </>
            )}
            {tab === "payments" && (projectPayments.length === 0 ? <div className={mv.empty}><strong>{u.noPayProject}</strong></div> : (
              <ul className={fx.miniList}>{projectPayments.map((x) => (
                <li key={x.id}><div><strong>{x.donor}</strong><small>{formatDay(x.receivedOn, lang)} · {d.channels[x.channel as keyof Dict["channels"]] ?? x.channel}</small></div><b>{formatTzs(x.amount)}</b><span className={mv.pill} data-tone={payTone(x)}>{d.status[x.status]}</span><button type="button" className={mv.act} onClick={() => { setProjectId(null); setPayId(x.id); }}>{u.open}</button></li>
              ))}</ul>
            ))}
            {tab === "use" && (
              <>
                <p className={fx.formSub}>{u.fundUseSub} {u.sUsed}: <b>{formatTzs(usedBy(proj.id))}</b></p>
                <FundUsePanel lang={lang} project={proj} meta={uses.projects[proj.id]} lines={uses.lines} d={d.use} c={c} />
              </>
            )}
          </div>
        )}
      </Sheet>

      <Sheet open={pay !== null} title={u.verifyTitle} subtitle={u.verifySub} closeLabel={u.close} onClose={() => setPayId(null)}>
        {pay && (
          <div className={fx.detail}>
            <dl className={fx.verifyBox}>
              <div><dt>{u.fProject}</dt><dd>{nameOf(pay.projectId)}</dd></div>
              <div><dt>{u.fAmount}</dt><dd>{formatTzs(pay.amount)}</dd></div>
              <div><dt>{u.fDonor}</dt><dd>{pay.donor}</dd></div>
              <div><dt>{u.fDate}</dt><dd>{formatDay(pay.receivedOn, lang)}</dd></div>
              <div><dt>{u.fChannel}</dt><dd>{d.channels[pay.channel as keyof Dict["channels"]] ?? pay.channel}</dd></div>
              <div><dt>{u.colStatus}</dt><dd><span className={mv.pill} data-tone={payTone(pay)}>{d.status[pay.status]}</span></dd></div>
            </dl>
            <DecideForm row={pay} d={d} c={c} me={me} />
          </div>
        )}
      </Sheet>

      <Sheet open={rec !== null} wide title={u.recordNew} subtitle={u.recordSub} closeLabel={u.close} onClose={() => setRec(null)}>
        {rec && <RecordForm projects={projects} initial={rec.project} lang={lang} d={d} onDone={() => setRec(null)} onCancel={() => setRec(null)} />}
      </Sheet>

      <Sheet open={fundPick !== null} title={u.aFund} subtitle={u.fundUseSub} closeLabel={u.close} onClose={() => setFundPick(null)}>
        {fundPick !== null && (
          <div className={fx.detail}>
            <ListSelect label={u.lblProject} value={fundPick === "ask" ? "" : fundPick} options={projects.map((x) => ({ value: x.id, label: title(x) }))} placeholder={u.pickProject} onChange={(v) => setFundPick(v)} />
            {fundPick !== "ask" && (() => { const x = projects.find((y) => y.id === fundPick); return x ? <FundUsePanel lang={lang} project={x} meta={uses.projects[x.id]} lines={uses.lines} d={d.use} c={c} /> : null; })()}
          </div>
        )}
      </Sheet>
    </>
  );
}
