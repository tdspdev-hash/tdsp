"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { shortDate } from "@/components/member/membership/format";
import { createClient } from "@/lib/supabase/client";
import type { StaffRequest } from "@/lib/data/staff";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import type { Locale } from "@/lib/i18n/config";
import { AdminDataTable, type DataLabels } from "./DataTable";
import styles from "./Staff.module.css";

type Dict = Dictionary["staff"]["panel"]["requests"];
const STATUSES = ["submitted", "in_review", "in_progress", "completed", "rejected"] as const;
const tone = (s: string) => (s === "completed" ? "ok" : s === "rejected" ? "bad" : "wait");

function Change({ row, d }: { row: StaffRequest; d: Dict }) {
  const router = useRouter();
  const [status, setStatus] = useState(row.status);
  const [stage, setStage] = useState(row.stage ?? "");
  const [note, setNote] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "ok" | "bad">("idle");
  const save = async () => {
    setState("busy");
    const { error } = await createClient().rpc("staff_update_service_request", { p_id: row.id, p_status: status, p_stage: stage, p_note: note || undefined });
    setState(error ? "bad" : "ok"); // "saved" only after the database confirms
    if (!error) router.refresh();
  };
  return (
    <div className={styles.form}>
      <label>{d.newStatus}<select value={status} onChange={(e) => setStatus(e.target.value)}>{STATUSES.map((s) => <option key={s} value={s}>{d.statuses[s]}</option>)}</select></label>
      <label>{d.stage}<input value={stage} maxLength={120} onChange={(e) => setStage(e.target.value)} /></label>
      <label>{d.note}<textarea rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></label>
      <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} disabled={state === "busy"} onClick={save}>{state === "busy" ? d.saving : d.save}</button>
      {(state === "ok" || state === "bad") && <p role="status" className={styles.msg} data-tone={state}>{state === "ok" ? d.saved : d.failed}</p>}
    </div>
  );
}

export function RequestsAdmin({ lang, d, labels, rows }: { lang: Locale; d: Dict; labels: DataLabels; rows: StaffRequest[] }) {
  const columns = (["ref", "subject", "type", "requester", "date"] as const).map((key) => ({ key, label: d.cols[key] }));
  const data = rows.map((r) => ({
    id: r.id,
    filter: r.status,
    status: { label: d.statuses[r.status as keyof Dict["statuses"]] ?? r.status, tone: tone(r.status) as "ok" | "bad" | "wait" },
    cells: { ref: r.reference, subject: r.subject, type: d.types[r.type as keyof Dict["types"]] ?? r.type, requester: r.requester ?? "-", date: r.createdAt ? shortDate(lang, r.createdAt) : "-" },
  }));
  return <AdminDataTable columns={columns} rows={data} labels={labels} filters={STATUSES.map((s) => ({ value: s, label: d.statuses[s] }))} renderActions={(id) => <Change row={rows.find((r) => r.id === id)!} d={d} />} />;
}
