"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { shortDate } from "@/components/member/membership/format";
import type { AgentRow } from "@/lib/data/agent";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { createClient } from "@/lib/supabase/client";
import { AdminConfirmDialog } from "./ConfirmDialog";
import { AdminDataTable, type DataLabels } from "./DataTable";
import styles from "./Staff.module.css";

type Dict = Dictionary["agent"]["admin"];
type Common = Dictionary["staff"]["panel"]["confirm"];
type Message = { tone: "ok" | "bad"; text: string } | null;
type Person = { client_id: string; full_name: string; phone: string | null };

const reason = (d: Dict, message: string, code?: string) =>
  code === "42501" && message === "forbidden" ? d.errors.forbidden : ((d.errors as Record<string, string>)[message] ?? d.errors.error);
const Note = ({ message }: { message: Message }) => message && <p role="status" className={styles.msg} data-tone={message.tone}>{message.text}</p>;

function Appoint({ d }: { d: Dict }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<Message>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    const { error } = await createClient().rpc("admin_appoint_agent", { p_email: email.trim() });
    if (error) return setMessage({ tone: "bad", text: reason(d, error.message, error.code) });
    setMessage({ tone: "ok", text: d.appointed });
    setEmail("");
    router.refresh();
  };
  return (
    <form className={`${styles.form} ${styles.item}`} onSubmit={submit} aria-label={d.appoint}>
      <h2>{d.appoint}</h2>
      <label>{d.email}<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      <button type="submit" className={`${styles.btn} ${styles.btnPrimary}`}>{d.appointButton}</button>
      <Note message={message} />
    </form>
  );
}

/** Suspend, reactivate or end an agent, and move one of their people. Every change needs a reason and is logged. */
function Manage({ agent, others, d, c }: { agent: AgentRow; others: AgentRow[]; d: Dict; c: Common }) {
  const router = useRouter();
  const [why, setWhy] = useState("");
  const [people, setPeople] = useState<Person[] | null>(null);
  const [person, setPerson] = useState("");
  const [target, setTarget] = useState("");
  const [asking, setAsking] = useState<{ label: string; run: () => Promise<{ error: { message: string; code?: string } | null }> } | null>(null);
  const [message, setMessage] = useState<Message>(null);
  const ask = (label: string, run: () => Promise<{ error: { message: string; code?: string } | null }>) => {
    setMessage(null);
    if (why.trim().length < 3) return setMessage({ tone: "bad", text: d.reasonRequired });
    setAsking({ label, run });
  };
  const status = (value: AgentRow["status"], label: string) => (
    <button type="button" className={styles.btn} onClick={() => ask(label, async () => await createClient().rpc("admin_set_agent_status", { p_agent: agent.id, p_status: value, p_reason: why.trim() }))}>{label}</button>
  );
  const load = async () => {
    const { data, error } = await createClient().rpc("admin_list_agent_clients", { p_agent: agent.id });
    if (error) return setMessage({ tone: "bad", text: reason(d, error.message, error.code) });
    setPeople(data as Person[]);
  };
  return (
    <div className={styles.form}>
      <label>{d.reason}<input value={why} maxLength={500} onChange={(e) => setWhy(e.target.value)} /></label>
      {agent.status === "active" ? status("suspended", d.suspend) : status("active", d.activate)}
      {agent.status !== "ended" && status("ended", d.end)}
      {people === null ? <button type="button" className={styles.btn} onClick={load}>{d.showPeople}</button> : people.length === 0 ? <p className={styles.muted}>{d.noPeople}</p> : (
        <>
          <label>{d.cols.people}<select value={person} onChange={(e) => setPerson(e.target.value)}><option value="" />{people.map((p) => <option key={p.client_id} value={p.client_id}>{p.full_name} {p.phone}</option>)}</select></label>
          <label>{d.moveTo}<select value={target} onChange={(e) => setTarget(e.target.value)}><option value="">{d.release}</option>{others.map((o) => <option key={o.id} value={o.id}>{o.name} ({o.people}/{o.limit})</option>)}</select></label>
          <button type="button" className={styles.btn} disabled={!person} onClick={() => ask(d.move, async () => await createClient().rpc("admin_reassign_client", { p_client: person, p_new_agent: target || null, p_reason: why.trim() }))}>{d.move}</button>
        </>
      )}
      <Note message={message} />
      <AdminConfirmDialog open={asking !== null} title={asking?.label ?? ""} text={agent.name} yes={c.yes} no={c.no} onNo={() => setAsking(null)} onYes={async () => {
        const { run } = asking!;
        setAsking(null);
        const { error } = await run();
        if (error) return setMessage({ tone: "bad", text: reason(d, error.message, error.code) });
        setMessage({ tone: "ok", text: d.saved });
        setPeople(null);
        setPerson("");
        router.refresh();
      }} />
    </div>
  );
}

export function AgentsAdmin({ lang, d, c, labels, rows }: { lang: Locale; d: Dict; c: Common; labels: DataLabels; rows: AgentRow[] }) {
  const columns = (["name", "phone", "people", "since"] as const).map((key) => ({ key, label: d.cols[key] }));
  const data = rows.map((r) => ({
    id: r.id,
    cells: { name: r.name || r.id.slice(0, 8), phone: r.phone ?? "-", people: `${r.people} / ${r.limit}${r.people >= r.limit ? ` · ${d.full}` : ""}`, since: shortDate(lang, r.since) },
    status: { label: d.statuses[r.status], tone: r.status === "active" ? ("ok" as const) : r.status === "ended" ? ("bad" as const) : ("wait" as const) },
    filter: r.status,
  }));
  return (
    <>
      <Appoint d={d} />
      {rows.length === 0 ? <p className={styles.empty}>{d.emptyTitle}</p> : (
        <AdminDataTable columns={columns} rows={data} labels={labels} filters={(["active", "suspended", "ended"] as const).map((v) => ({ value: v, label: d.statuses[v] }))}
          renderActions={(id) => <Manage agent={rows.find((r) => r.id === id)!} others={rows.filter((r) => r.id !== id && r.status === "active")} d={d} c={c} />} />
      )}
    </>
  );
}
