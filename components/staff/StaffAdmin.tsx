"use client";

import { useState } from "react";
import { shortDate } from "@/components/member/membership/format";
import { createClient } from "@/lib/supabase/client";
import type { StaffPerson } from "@/lib/data/staff";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import type { Locale } from "@/lib/i18n/config";
import { PERMISSION_KEYS } from "@/lib/staff/config";
import { AdminConfirmDialog } from "./ConfirmDialog";
import { AdminDataTable, type DataLabels } from "./DataTable";
import styles from "./Staff.module.css";

type Dict = Dictionary["staff"]["panel"]["staff"];
type Common = Dictionary["staff"]["panel"]["confirm"];

/** Grant or revoke one permission. The database decides who may do it and refuses changes to your own access. */
function Access({ person, d, c }: { person: StaffPerson; d: Dict; c: Common }) {
  const [permission, setPermission] = useState<string>(PERMISSION_KEYS[0]);
  const [reason, setReason] = useState("");
  const [asking, setAsking] = useState<"grant" | "revoke" | null>(null);
  const [message, setMessage] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const ask = (kind: "grant" | "revoke") => {
    setMessage(null);
    if (!reason.trim()) return setMessage({ tone: "bad", text: d.reasonRequired });
    setAsking(kind);
  };
  const run = async () => {
    const kind = asking!;
    setAsking(null);
    const args = { p_user: person.userId, p_permission: permission, p_reason: reason.trim() };
    const { error } = await createClient().rpc(kind === "grant" ? "admin_grant_permission" : "admin_revoke_permission", args);
    setMessage(error ? { tone: "bad", text: d.denied } : { tone: "ok", text: kind === "grant" ? d.granted : d.revoked });
  };
  return (
    <div className={styles.form}>
      <label>{d.permission}<select value={permission} onChange={(e) => setPermission(e.target.value)}>{PERMISSION_KEYS.map((k) => <option key={k} value={k}>{k}</option>)}</select></label>
      <label>{d.reason}<input value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} /></label>
      <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => ask("grant")}>{d.grant}</button>
      <button type="button" className={styles.btn} onClick={() => ask("revoke")}>{d.revoke}</button>
      {message && <p role="status" className={styles.msg} data-tone={message.tone}>{message.text}</p>}
      <AdminConfirmDialog open={asking !== null} title={asking === "revoke" ? d.confirmRevoke : d.confirmGrant} text={`${person.name}: ${permission}`} yes={c.yes} no={c.no} onYes={run} onNo={() => setAsking(null)} />
    </div>
  );
}

export function StaffAdmin({ lang, d, c, labels, rows, selfId }: { lang: Locale; d: Dict; c: Common; labels: DataLabels; rows: StaffPerson[]; selfId: string }) {
  const columns = (["name", "roles", "since"] as const).map((key) => ({ key, label: d.cols[key] }));
  const data = rows.map((r) => ({ id: r.userId, cells: { name: r.name || r.userId.slice(0, 8), roles: r.roles.map((x) => d.roleNames[x as keyof Dict["roleNames"]] ?? x).join(", "), since: r.since ? shortDate(lang, r.since) : "-" } }));
  return <AdminDataTable columns={columns} rows={data} labels={labels} renderActions={(id) => (id === selfId ? <p className={styles.muted}>{d.denied}</p> : <Access person={rows.find((r) => r.userId === id)!} d={d} c={c} />)} />;
}
