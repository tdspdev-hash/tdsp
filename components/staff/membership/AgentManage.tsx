"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRightLeft, Search, UserRound, Users } from "lucide-react";
import ag from "../agents/Agents.module.css";
import { initials } from "../agents/util";
import { shortDate } from "@/components/member/membership/format";
import type { AgentRow } from "@/lib/data/agent";
import type { AuditEntry } from "@/lib/data/staff";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { createClient } from "@/lib/supabase/client";
import { AdminConfirmDialog } from "../ConfirmDialog";
import { ListSelect } from "./ListSelect";
import styles from "./Membership.module.css";

type Dict = Dictionary["agent"]["admin"];
type Common = Dictionary["staff"]["panel"]["confirm"];
type Person = { client_id: string; full_name: string; phone: string | null; registered_at: string; application_status: string | null };
type Message = { tone: "ok" | "bad"; text: string } | null;
export type AgentAudit = { state: "ok" | "forbidden" | "error"; rows: AuditEntry[] };
type Run = () => Promise<{ error: { message: string; code?: string } | null }>;

export type AgentTab = "overview" | "people" | "status" | "activity";

export const agentError = (d: Dict, message: string, code?: string) =>
  code === "42501" && message === "forbidden" ? d.errors.forbidden : ((d.errors as Record<string, string>)[message] ?? d.errors.error);

/** One agent: summary, the people they registered (loaded on request), status changes and the audit trail. Every change needs a reason, a confirmation and is checked by the database. */
export function AgentManage({ agent, others, audit, lang, d, c, full = false, tab: tabProp, onTab }: { agent: AgentRow; others: AgentRow[]; audit: AgentAudit; lang: Locale; d: Dict; c: Common; /** Lets the page header and quick actions switch tabs. */ tab?: AgentTab; onTab?: (t: AgentTab) => void; /** On the agent's own page: an Overview tab is added and the summary card is left to the page header. */ full?: boolean }) {
  const u = d.ui;
  const router = useRouter();
  const [own, setOwn] = useState<AgentTab>(full ? "overview" : "people");
  const tab = tabProp ?? own;
  // On the agent's own page the people load when their tab opens (the dialog keeps the explicit button).
  const setTab = (t: AgentTab) => { setOwn(t); onTab?.(t); if (full && t === "people" && people === null && !loading) void load(); };
  const [find, setFind] = useState("");
  const [people, setPeople] = useState<Person[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [person, setPerson] = useState("");
  const [target, setTarget] = useState("");
  const [why, setWhy] = useState("");
  const [message, setMessage] = useState<Message>(null);
  const [asking, setAsking] = useState<{ label: string; run: Run } | null>(null);
  const name = agent.name || agent.id.slice(0, 8);
  const tone = agent.status === "active" ? "ok" : "grey";

  async function load() {
    setLoading(true); setMessage(null);
    const { data, error } = await createClient().rpc("admin_list_agent_clients", { p_agent: agent.id });
    setLoading(false);
    if (error) return setMessage({ tone: "bad", text: agentError(d, error.message, error.code) });
    setPeople(data as Person[]);
  }
  function ask(label: string, run: Run) {
    setMessage(null);
    if (why.trim().length < 3) return setMessage({ tone: "bad", text: d.reasonRequired });
    setAsking({ label, run });
  }
  const setStatus = (value: AgentRow["status"], label: string) => ask(label, async () => await createClient().rpc("admin_set_agent_status", { p_agent: agent.id, p_status: value, p_reason: why.trim() }));
  const moveAgents = [{ value: "", label: d.release }, ...others.map((o) => ({ value: o.id, label: `${o.name || o.id.slice(0, 8)} (${o.people}/${o.limit})` }))];
  const picks = (people ?? []).map((p) => ({ value: p.client_id, label: `${p.full_name} ${p.phone ?? ""}`.trim() }));
  const shown = (people ?? []).filter((p) => !find.trim() || `${p.full_name} ${p.phone ?? ""}`.toLowerCase().includes(find.trim().toLowerCase()));
  const appLabel = (s: string | null) => (s ? (u.appStatuses as Record<string, string>)[s] ?? s : u.noApp);

  return (
    <>
      {!full && <div className={styles.summaryCard}>
        <div className={styles.summaryTop}>
          <span className={styles.avatar} aria-hidden="true"><UserRound size={22} /></span>
          <div><strong>{name}</strong><small>{agent.phone ?? u.notProvided}</small></div>
          <span className={styles.pill} data-tone={tone}>{d.statuses[agent.status]}</span>
        </div>
        <dl className={styles.facts3}>
          <div><dt>{u.appointed}</dt><dd>{shortDate(lang, agent.since)}</dd></div>
          <div><dt>{u.capacityLabel}</dt><dd>{agent.people} {u.capacity.replace("{limit}", String(agent.limit))}</dd></div>
          <div><dt>{u.statusLabel}</dt><dd>{agent.people >= agent.limit ? u.full : d.statuses[agent.status]}</dd></div>
        </dl>
      </div>}
      <div className={full ? ag.tabs : styles.dtabs} role="tablist" aria-label={u.tabsLabel}>
        {((full ? ["overview", "people", "activity", "status"] : ["people", "status", "activity"]) as ("overview" | "people" | "status" | "activity")[]).map((k) => <button key={k} type="button" role="tab" id={`ag-tab-${k}`} aria-selected={tab === k} aria-controls={`ag-panel-${k}`} onClick={() => setTab(k)}>{k === "overview" ? u.tabOverview : k === "people" ? (full ? u.peopleCount.replace("{n}", String(agent.people)) : u.tabPeople) : k === "status" ? (full ? u.tabManage : u.tabStatus) : u.tabActivity}</button>)}
      </div>
      <div role="tabpanel" id={`ag-panel-${tab}`} aria-labelledby={`ag-tab-${tab}`} className={styles.section}>
        {tab === "overview" && (
          <div className={styles.overviewGrid}>
            <section className={styles.card}>
              <h3>{u.capTitle}</h3>
              <div className={styles.cap} style={{ marginTop: 8 }}>
                <span style={{ display: "flex", justifyContent: "space-between" }}><b>{agent.people} {u.capacity.replace("{limit}", String(agent.limit))}</b><span>{u.capUsed.replace("{pct}", String(Math.round((agent.people / Math.max(1, agent.limit)) * 100)))}</span></span>
                <div className={styles.capTrack}><div className={styles.capFill} data-full={agent.people >= agent.limit} style={{ width: `${Math.min(100, Math.round((agent.people / Math.max(1, agent.limit)) * 100))}%` }} /></div>
              </div>
              <dl className={styles.facts3} style={{ marginTop: 14, textAlign: "center" }}>
                <div className={styles.numBox}><dd>{agent.people}</dd><dt>{u.registered}</dt></div>
                <div className={styles.numBox}><dd>{Math.max(0, agent.limit - agent.people)}</dd><dt>{u.remaining}</dt></div>
                <div className={styles.numBox}><dd>{agent.limit}</dd><dt>{u.maximum}</dt></div>
              </dl>
            </section>
            <section className={styles.card}>
              <h3>{u.agentInfo}</h3>
              <dl className={styles.infoList}>
                <div><dt>{u.agentName}</dt><dd>{name}</dd></div>
                <div><dt>{d.cols.phone}</dt><dd>{agent.phone ?? u.notProvided}</dd></div>
                <div><dt>{d.cols.status}</dt><dd><span className={styles.pill} data-tone={tone}>{d.statuses[agent.status]}</span></dd></div>
                <div><dt>{u.appointed}</dt><dd>{shortDate(lang, agent.since)}</dd></div>
              </dl>
            </section>
            <div className={`${ag.qaGrid}`} style={{ gridColumn: "1 / -1" }}>
              <section className={styles.card}>
                <h3>{u.quickTitle}</h3>
                <p className={styles.muted}>{u.quickNote}</p>
                <div className={ag.qa}>
                  <button type="button" onClick={() => setTab("people")}><Users size={18} aria-hidden="true" />{u.viewPeople}</button>
                  {agent.status !== "ended" && <button type="button" onClick={() => setTab("status")}><ArrowRightLeft size={18} aria-hidden="true" />{u.changeStatus}</button>}
                  {agent.status !== "ended" && <button type="button" className={ag.danger} onClick={() => setTab("status")}>{u.endAppointment}</button>}
                </div>
              </section>
              <section className={styles.card}>
                <h3>{u.aboutTitle}</h3>
                <p className={styles.muted}>{u.aboutText.replace("{limit}", String(agent.limit))}</p>
              </section>
            </div>
          </div>
        )}
        {tab === "people" && (
          <section className={styles.card}>
            <h3>{u.peopleTitle}</h3>
            <p className={styles.muted}>{u.peopleNote}</p>
            {people === null ? <button type="button" className={styles.stop} style={{ marginTop: 12 }} disabled={loading} onClick={() => void load()}>{loading ? u.loading : u.loadPeople}</button>
              : people.length === 0 ? <p className={styles.muted} role="status">{d.noPeople}</p>
              : (
                <>
                  {full && <div className={ag.search}><Search size={18} aria-hidden="true" /><input type="search" aria-label={u.searchPeople} placeholder={u.searchPeople} value={find} onChange={(e) => setFind(e.target.value)} /></div>}
                  {shown.length === 0 ? <p className={styles.muted} role="status" style={{ marginTop: 10 }}>{u.noPeopleMatch}</p> : (
                    <ul className={styles.peopleList}>
                      {shown.map((p) => (
                        <li key={p.client_id} className={full ? ag.personCard : undefined} style={full ? { display: "flex" } : undefined}>
                          {full && <span className={ag.initials} aria-hidden="true">{initials(p.full_name)}</span>}
                          <div><strong>{p.full_name}</strong><small>{p.phone ?? u.notProvided}</small><small>{u.pSince}: {shortDate(lang, p.registered_at)}</small></div>
                          <span className={styles.pill} data-tone={p.application_status === "approved" ? "ok" : p.application_status === "rejected" ? "bad" : undefined}>{appLabel(p.application_status)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <h3 style={{ marginTop: 16 }}>{u.moveTitle}</h3>
                  <div className={styles.formGrid}>
                    <ListSelect label={u.movePerson} value={person} placeholder={u.moveSelect} options={picks} onChange={setPerson} />
                    <ListSelect label={u.moveTarget} value={target} placeholder={d.release} options={moveAgents} onChange={setTarget} />
                    <label className={styles.field}>{u.reasonLabel}<textarea rows={2} value={why} maxLength={500} onChange={(e) => setWhy(e.target.value)} placeholder={u.reasonPh} /></label>
                    <button type="button" className={styles.go} disabled={!person} onClick={() => ask(u.moveConfirm, async () => await createClient().rpc("admin_reassign_client", { p_client: person, p_new_agent: target || null, p_reason: why.trim() }))}>{u.moveBtn}</button>
                  </div>
                </>
              )}
          </section>
        )}
        {tab === "status" && (
          <section className={styles.card}>
            <h3>{u.statusTitle}</h3>
            <p className={styles.muted}>{u.statusNote}</p>
            <div className={styles.formGrid} style={{ marginTop: 12 }}>
              <label className={styles.field}>{u.reasonLabel}<textarea rows={3} value={why} maxLength={500} onChange={(e) => setWhy(e.target.value)} placeholder={u.reasonPh} /></label>
              <div className={styles.btnRow} style={{ gridTemplateColumns: "1fr 1fr" }}>
                {agent.status === "active" ? <button type="button" className={styles.go} onClick={() => setStatus("suspended", d.suspend)}>{d.suspend}</button>
                  : agent.status === "suspended" ? <button type="button" className={styles.go} onClick={() => setStatus("active", d.activate)}>{d.activate}</button> : null}
                {agent.status !== "ended" && <button type="button" className={`${styles.go} ${styles.danger}`} onClick={() => setStatus("ended", d.end)}>{d.end}</button>}
              </div>
            </div>
          </section>
        )}
        {tab === "activity" && (
          <section className={styles.card}>
            <h3>{u.actTitle}</h3>
            <p className={styles.muted}>{u.actNote}</p>
            {audit.state === "forbidden" ? <p className={styles.muted} role="status">{u.actForbidden}</p>
              : audit.state === "error" ? <p className={styles.msg} data-tone="bad" role="alert">{u.actError}</p>
              : audit.rows.length === 0 ? <p className={styles.muted} role="status">{u.actEmpty}</p>
              : <ol className={styles.timeline} style={{ marginTop: 10 }}>{audit.rows.map((e) => <li key={e.id}><div><strong>{e.action.replace(/[._]/g, " ")}</strong><small>{shortDate(lang, e.createdAt)}{e.actor ? ` · ${u.actWho} ${e.actor}` : ""}</small></div></li>)}</ol>}
          </section>
        )}
        {message && <p role="status" className={styles.msg} data-tone={message.tone}>{message.text}</p>}
        {tab !== "overview" && <p className={styles.muted} style={{ margin: 0, fontSize: "0.8rem" }}>{u.limitNote.replace("{limit}", String(agent.limit))}</p>}
      </div>
      <AdminConfirmDialog open={asking !== null} title={asking?.label ?? ""} text={name} yes={c.yes} no={c.no} onNo={() => setAsking(null)} onYes={async () => {
        const { run } = asking!;
        setAsking(null);
        const { error } = await run();
        if (error) return setMessage({ tone: "bad", text: agentError(d, error.message, error.code) });
        setMessage({ tone: "ok", text: d.saved });
        setPeople(null); setPerson(""); setWhy("");
        router.refresh();
      }} />
    </>
  );
}
