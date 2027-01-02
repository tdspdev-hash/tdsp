"use client";

import { useRouter } from "next/navigation";
import { staffPath } from "@/lib/staff/config";
import { useState } from "react";
import { CalendarDays, Info, Mail, ChevronLeft, ChevronRight, ChevronRight as Chev, Phone, Search, UserCheck, UserMinus, UserPlus, UsersRound, UserX } from "lucide-react";
import { shortDate } from "@/components/member/membership/format";
import type { AgentRow } from "@/lib/data/agent";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { createClient } from "@/lib/supabase/client";
import { AdminConfirmDialog } from "./ConfirmDialog";
import { AgentManage, agentError, type AgentAudit } from "./membership/AgentManage";
import { DashboardStatCard } from "./dashboard/DashboardStatCard";
import ag from "./agents/Agents.module.css";
import { initials, pctOf } from "./agents/util";
import mv from "./membership/Membership.module.css";
import { Sheet } from "./membership/Sheet";
import { MoreMenu } from "./preview/DataList";

type Dict = Dictionary["agent"]["admin"];
type Common = Dictionary["staff"]["panel"]["confirm"];
const norm = (v: string | null | undefined) => (v ?? "").toLowerCase();
const STATUSES = ["active", "suspended", "ended"] as const;

function Appoint({ d, c, onDone }: { d: Dict; c: Common; onDone: () => void }) {
  const u = d.ui;
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !email.trim()) return;
    setMsg(null); setAsking(true);
  }
  async function confirm() {
    setAsking(false);
    if (busy) return;
    setBusy(true); setMsg(null);
    const { error } = await createClient().rpc("admin_appoint_agent", { p_email: email.trim() });
    setBusy(false);
    if (error) return setMsg({ tone: "bad", text: agentError(d, error.message, error.code) });
    setMsg({ tone: "ok", text: d.appointed }); setEmail("");
    router.refresh();
  }
  return (
    <form className={mv.formGrid} onSubmit={submit} noValidate={false}>
      <p className={mv.muted}>{u.appointNote}</p>
      <label className={mv.field}><span>{d.email} <span aria-hidden="true" style={{ color: "#b3261e" }}>*</span></span>
        <span className={mv.fieldIcon}><Mail size={18} aria-hidden="true" /><input type="email" required autoComplete="off" inputMode="email" value={email} placeholder={u.emailPh} onChange={(e) => setEmail(e.target.value)} /></span>
      </label>
      <div className={mv.reqBox}>
        <Info size={20} aria-hidden="true" />
        <div><strong>{u.reqTitle}</strong><ul><li>{u.req1}</li><li>{u.req2}</li><li>{u.req3.replace("{limit}", "50")}</li></ul></div>
      </div>
      {msg && <p role="status" className={mv.msg} data-tone={msg.tone}>{msg.text}</p>}
      <div className={`${mv.btnRow} ${mv.ordered}`} style={{ gridTemplateColumns: "1fr 1fr" }}>
        <button type="button" className={mv.stop} onClick={onDone}>{u.cancel}</button>
        <button type="submit" className={mv.go} disabled={busy || !email.trim()}>{busy ? u.loading : u.appointOpen}</button>
      </div>
      <AdminConfirmDialog open={asking} title={u.confirmAppointTitle} text={u.confirmAppointText.replace("{email}", email.trim())} yes={c.yes} no={c.no} onNo={() => setAsking(false)} onYes={() => void confirm()} />
    </form>
  );
}

/** Agents: header with the primary action, five figures, status pills, filters (applied with the button), table (cards on small screens), and the appoint and quick-manage dialogs. All figures come from admin_list_agents. */
export function AgentsView({ lang, d, c, rows, audit }: { lang: Locale; d: Dict; c: Common; rows: AgentRow[]; audit: Record<string, AgentAudit> }) {
  const u = d.ui;
  const router = useRouter();
  const [applied, setApplied] = useState({ q: "", status: "all", from: "", to: "" });
  const [draft, setDraft] = useState(applied);
  const [size, setSize] = useState(10);
  const [page, setPage] = useState(0);
  const [openId, setOpenId] = useState<string | null>(null);
  const [appoint, setAppoint] = useState(false);
  const [doomed, setDoomed] = useState<AgentRow | null>(null);
  const [notice, setNotice] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const remove = async () => {
    if (!doomed) return;
    const id = doomed.id;
    setDoomed(null);
    setNotice(null);
    const { error } = await createClient().rpc("admin_delete_agent" as never, { p_agent: id } as never);
    if (error) return setNotice({ tone: "bad", text: agentError(d, (error as { message: string }).message, (error as { code?: string }).code) });
    setNotice({ tone: "ok", text: u.deleted });
    router.refresh();
  };
  const go = (id: string) => router.push(`${staffPath(lang, "agents")}/${id}`);
  const day = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Dar_es_Salaam" }).format(new Date(iso));
  const q = norm(applied.q).trim();
  const list = rows.filter((r) => (applied.status === "all" || r.status === applied.status) && (!applied.from || day(r.since) >= applied.from) && (!applied.to || day(r.since) <= applied.to) && (!q || norm(r.name).includes(q) || norm(r.phone).includes(q)));
  const pages = Math.max(1, Math.ceil(list.length / size));
  const cur = Math.min(page, pages - 1);
  const slice = list.slice(cur * size, cur * size + size);
  const filtering = applied.q !== "" || applied.status !== "all" || applied.from !== "" || applied.to !== "" || JSON.stringify(draft) !== JSON.stringify(applied);
  const open = rows.find((r) => r.id === openId) ?? null;
  const nm = (r: AgentRow) => r.name || r.id.slice(0, 8);
  const count = (s: string) => (s === "all" ? rows.length : rows.filter((r) => r.status === s).length);
  const pill = (r: AgentRow) => <span className={mv.pill} data-tone={r.status === "active" ? "ok" : r.status === "suspended" ? "wait" : "bad"}>{d.statuses[r.status]}</span>;
  const menu = (r: AgentRow) => <MoreMenu label={u.more} items={[{ label: u.view, onClick: () => go(r.id) }, { label: u.edit, onClick: () => setOpenId(r.id) }, { label: u.delete, onClick: () => setDoomed(r) }]} />;
  const apply = () => { setApplied(draft); setPage(0); };
  const reset = () => { const z = { q: "", status: "all", from: "", to: "" }; setDraft(z); setApplied(z); setPage(0); };
  const pickStatus = (s: string) => { const n = { ...draft, status: s }; setDraft(n); setApplied({ ...applied, status: s }); setPage(0); };
  const statusOptions = [{ value: "all", label: u.all }, ...STATUSES.map((s) => ({ value: s, label: d.statuses[s] }))];

  // Capacity counts active agents only: the people they hold against what each may hold.
  const act = rows.filter((r) => r.status === "active");
  const used = act.reduce((t, r) => t + r.people, 0), cap = act.reduce((t, r) => t + r.limit, 0);
  const pct = pctOf(used, cap);
  const appointBtn = (cls: string) => <button type="button" className={`${mv.go} ${cls}`} onClick={() => setAppoint(true)}><UserPlus size={18} aria-hidden="true" />{u.appointOpen}</button>;

  return (
    <>
      {notice && <p role="status" className={mv.msg} data-tone={notice.tone}>{notice.text}</p>}
      <header className={ag.top}>
        <div>
          <div className={ag.titleRow}><span className={ag.titleIcon} aria-hidden="true"><UsersRound size={26} /></span><h1>{u.title}</h1></div>
          <p>{u.subtitle}</p>
        </div>
        {appointBtn(ag.deskOnly)}
      </header>

      <ul className={ag.kpis} aria-label={u.kpiLabel}>
        <li><DashboardStatCard Icon={UsersRound} tone="green" label={u.kpiTotal} value={rows.length} /></li>
        <li><DashboardStatCard Icon={UserCheck} tone="green" label={u.kpiActive} value={count("active")} /></li>
        <li><DashboardStatCard Icon={UserMinus} tone="gold" label={u.kpiSuspended} value={count("suspended")} /></li>
        <li><DashboardStatCard Icon={UserX} tone="grey" label={u.kpiEnded} value={count("ended")} /></li>
        <li>
          <div className={ag.capCard}>
            <div className={ag.capHead}><span><UsersRound size={20} aria-hidden="true" />{u.kpiPeople}</span><b>{used} / {cap}</b></div>
            <div className={mv.capTrack} role="img" aria-label={`${used}/${cap}`}><div className={mv.capFill} style={{ width: `${pct}%` }} /></div>
            <div className={ag.capFoot}><span>{u.capUsed.replace("{pct}", String(pct))}</span><span>{u.capRemaining.replace("{n}", String(Math.max(0, cap - used)))}</span></div>
          </div>
        </li>
      </ul>
      {appointBtn(ag.mobOnly)}
      <div style={{ height: 12 }} />

      <div className={ag.tabs} role="group" aria-label={u.status}>
        {(["all", ...STATUSES] as const).map((s) => <button key={s} type="button" aria-pressed={applied.status === s} onClick={() => pickStatus(s)}>{s === "all" ? u.allAgents : d.statuses[s]} ({count(s)})</button>)}
      </div>

      <form className={`${mv.toolbar} ${ag.toolbarA}`} role="search" aria-label={u.searchLabel} onSubmit={(e) => { e.preventDefault(); apply(); }}>
        <label className={mv.search}><span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>{u.searchLabel}</span>
          <Search size={18} aria-hidden="true" />
          <input type="search" value={draft.q} onChange={(e) => setDraft({ ...draft, q: e.target.value })} placeholder={u.searchPh} />
        </label>
        <label className={ag.hideMobile}>{u.status}<select value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value })}>{statusOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
        <div className={mv.dates} style={{ gridColumn: undefined }}>
          <label>{u.dateFrom}<input type="date" value={draft.from} max={draft.to || undefined} onChange={(e) => setDraft({ ...draft, from: e.target.value })} /></label>
          <label>{u.dateTo}<input type="date" value={draft.to} min={draft.from || undefined} onChange={(e) => setDraft({ ...draft, to: e.target.value })} /></label>
        </div>
        <button type="button" className={mv.reset} disabled={!filtering} onClick={reset}>{u.reset}</button>
        <button type="submit" className={ag.apply}>{u.applyFilters}</button>
      </form>
      <p className={mv.summary} aria-live="polite">{list.length === 0 ? u.showing.replace("{from}", "0").replace("{to}", "0").replace("{total}", "0") : u.showing.replace("{from}", String(cur * size + 1)).replace("{to}", String(cur * size + slice.length)).replace("{total}", String(list.length))}</p>

      {rows.length === 0 ? <div className={mv.empty}><strong>{u.empty}</strong><span>{u.emptyHint}</span></div>
        : list.length === 0 ? <div className={mv.empty}><strong>{u.none}</strong><span>{u.noneHint}</span></div>
        : (
          <>
            <div className={mv.tableCard}>
              <table className={mv.table} aria-label={u.title}>
                <thead><tr><th scope="col">{u.colAgent}</th><th scope="col">{d.cols.phone}</th><th scope="col">{d.cols.people}</th><th scope="col">{u.colCapacity}</th><th scope="col">{u.appointed}</th><th scope="col">{d.cols.status}</th><th scope="col">{u.colActions}</th></tr></thead>
                <tbody>
                  {slice.map((r) => (
                    <tr key={r.id}>
                      <td><div className={mv.who}><span className={ag.initials} aria-hidden="true">{initials(nm(r))}</span><strong>{nm(r)}</strong></div></td>
                      <td style={{ whiteSpace: "nowrap" }}>{r.phone ?? u.notProvided}</td>
                      <td style={{ whiteSpace: "nowrap" }}>{r.people} / {r.limit}</td>
                      <td><div className={ag.pctCell}><span>{pctOf(r.people, r.limit)}%</span><div className={mv.capTrack} role="img" aria-label={`${r.people}/${r.limit}`}><div className={mv.capFill} data-full={r.people >= r.limit} style={{ width: `${pctOf(r.people, r.limit)}%` }} /></div></div></td>
                      <td style={{ whiteSpace: "nowrap" }}>{shortDate(lang, r.since)}</td>
                      <td>{pill(r)}</td>
                      <td><div className={mv.actions}><button type="button" className={`${mv.act} ${mv.primary}`} onClick={() => go(r.id)}>{u.open}</button>{menu(r)}</div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className={mv.records} aria-label={u.title}>
              {slice.map((r) => (
                <li key={r.id} className={mv.record}>
                  <button type="button" className={ag.cardLink} onClick={() => go(r.id)} aria-label={`${u.open}: ${nm(r)}`}>
                    <span className={ag.cardTop}>
                      <span className={ag.initials} aria-hidden="true">{initials(nm(r))}</span>
                      <span><strong>{nm(r)}</strong></span>
                      {pill(r)}
                      <Chev className={ag.chev} size={20} aria-hidden="true" />
                    </span>
                    <ul className={mv.meta}>
                      <li><Phone size={16} aria-hidden="true" />{r.phone ?? u.notProvided}</li>
                      <li><CalendarDays size={16} aria-hidden="true" />{u.appointed}: {shortDate(lang, r.since)}</li>
                    </ul>
                    <span className={ag.capLine}><span>{r.people} / {r.limit} {u.peopleWord}</span><span>{u.capUsed.replace("{pct}", String(pctOf(r.people, r.limit)))}</span></span>
                    <span className={mv.capTrack} aria-hidden="true"><span className={mv.capFill} data-full={r.people >= r.limit} style={{ display: "block", width: `${pctOf(r.people, r.limit)}%` }} /></span>
                  </button>
                  {menu(r)}
                </li>
              ))}
            </ul>
            <div className={mv.pager}>
              <label style={{ display: "flex", alignItems: "center", gap: 8 }}>{u.rows}
                <select value={size} onChange={(e) => { setSize(Number(e.target.value)); setPage(0); }}>{[10, 25, 50].map((n) => <option key={n} value={n}>{n}</option>)}</select>
              </label>
              <div>
                <button type="button" aria-label={u.prev} disabled={cur === 0} onClick={() => setPage(cur - 1)}><ChevronLeft size={18} aria-hidden="true" /></button>
                <span className={mv.current} aria-label={u.page.replace("{n}", String(cur + 1)).replace("{total}", String(pages))}>{cur + 1}</span>
                <button type="button" aria-label={u.next} disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)}><ChevronRight size={18} aria-hidden="true" /></button>
              </div>
            </div>
          </>
        )}

      <AdminConfirmDialog open={!!doomed} title={u.deleteTitle.replace("{name}", doomed ? nm(doomed) : "")} text={u.deleteText.replace("{n}", String(doomed?.people ?? 0))} yes={c.yes} no={c.no} onNo={() => setDoomed(null)} onYes={() => void remove()} />
      <Sheet open={!!open} title={u.manageTitle} closeLabel={u.close} onClose={() => setOpenId(null)}>
        {open && <AgentManage key={open.id} agent={open} others={rows.filter((r) => r.id !== open.id && r.status === "active")} audit={audit[open.id] ?? { state: "ok", rows: [] }} lang={lang} d={d} c={c} />}
      </Sheet>
      <Sheet open={appoint} title={u.appointTitle} closeLabel={u.close} onClose={() => setAppoint(false)}>
        {appoint && <Appoint d={d} c={c} onDone={() => setAppoint(false)} />}
      </Sheet>
    </>
  );
}
