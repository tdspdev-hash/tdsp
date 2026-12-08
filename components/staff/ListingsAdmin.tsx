"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { shortDate } from "@/components/member/membership/format";
import { createClient } from "@/lib/supabase/client";
import type { StaffListing, StaffNeed } from "@/lib/data/staff";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import type { Locale } from "@/lib/i18n/config";
import { AdminConfirmDialog } from "./ConfirmDialog";
import { AdminDataTable, type DataLabels } from "./DataTable";
import styles from "./Staff.module.css";

type Dict = Dictionary["staff"]["panel"]["listings"];
type Common = Dictionary["staff"]["panel"]["confirm"];
const STATUSES = ["submitted", "approved", "rejected", "withdrawn", "expired"] as const;
const tone = (s: string) => (s === "approved" ? "ok" : s === "submitted" ? "wait" : "bad");

function Review({ row, d, c }: { row: StaffListing; d: Dict; c: Common }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const decide = async (decision: "approved" | "rejected") => {
    setAsking(false);
    setBusy(true);
    const { error } = await createClient().rpc("staff_review_market_listing", { p_id: row.id, p_decision: decision, p_note: note.trim() || undefined });
    setBusy(false);
    setMessage(error ? { tone: "bad", text: d.failed } : { tone: "ok", text: decision === "approved" ? d.approvedDone : d.rejectedDone });
    if (!error) router.refresh();
  };
  const reject = () => (note.trim() ? void decide("rejected") : setMessage({ tone: "bad", text: d.noteRequired }));

  return (
    <div className={styles.form}>
      {row.status !== "submitted" ? <p>{row.note ? `${d.note}: ${row.note}` : d.closed}</p> : (
        <>
          <label>{d.note}<textarea rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></label>
          <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} disabled={busy} onClick={() => setAsking(true)}>{d.approve}</button>
          <button type="button" className={styles.btn} disabled={busy} onClick={reject}>{d.reject}</button>
        </>
      )}
      {message && <p role="status" className={styles.msg} data-tone={message.tone}>{message.text}</p>}
      <AdminConfirmDialog open={asking} title={d.confirmTitle} text={d.confirmText} yes={c.yes} no={c.no} onYes={() => void decide("approved")} onNo={() => setAsking(false)} />
    </div>
  );
}

export function ListingsAdmin({ lang, d, c, labels, rows }: { lang: Locale; d: Dict; c: Common; labels: DataLabels; rows: StaffListing[] }) {
  const columns = (["produce", "quantity", "lister", "period", "date"] as const).map((key) => ({ key, label: d.cols[key] }));
  const day = (v: string | null) => (v ? shortDate(lang, `${v.slice(0, 10)}T00:00:00Z`) : "…");
  const data = rows.map((r) => ({
    id: r.id,
    filter: r.status,
    status: { label: d.statuses[r.status as keyof Dict["statuses"]] ?? r.status, tone: tone(r.status) as "ok" | "bad" | "wait" },
    cells: { produce: r.produce, quantity: r.quantity ?? "-", lister: r.lister, period: r.from || r.until ? `${day(r.from)} – ${day(r.until)}` : "-", date: day(r.createdAt) },
  }));
  return <AdminDataTable columns={columns} rows={data} labels={labels} filters={STATUSES.map((s) => ({ value: s, label: d.statuses[s] }))} renderActions={(id) => <Review row={rows.find((r) => r.id === id)!} d={d} c={c} />} />;
}

/** TDSP's manual connection: one buyer need with one approved listing. The database has no way to list past matches. */
function Match({ need, listings, d, c }: { need: StaffNeed; listings: StaffListing[]; d: Dict; c: Common }) {
  const router = useRouter();
  const [listing, setListing] = useState("");
  const [note, setNote] = useState("");
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const n = d.needs;
  const options = listings.filter((l) => l.listerId !== need.buyerId); // never match a person with themselves
  const chosen = options.find((l) => l.id === listing);
  const run = async () => {
    setAsking(false);
    setBusy(true);
    const { error } = await createClient().rpc("staff_create_match", { p_listing: listing, p_requirement: need.id, p_note: note.trim() || undefined });
    setBusy(false);
    setMessage(error ? { tone: "bad", text: error.code === "23505" ? n.already : n.failed } : { tone: "ok", text: n.done });
    if (!error) router.refresh();
  };
  return (
    <div className={styles.form}>
      <p>{n.buyer}: {need.buyer}{need.phone ? ` · ${need.phone}` : ""}</p>
      {need.status !== "open" && need.status !== "matched" ? <p>{n.closed}</p> : options.length === 0 ? <p>{n.noListings}</p> : (
        <>
          <label>{n.pick}<select value={listing} onChange={(e) => { setListing(e.target.value); setMessage(null); }}><option value="">{n.choose}</option>{options.map((l) => <option key={l.id} value={l.id}>{l.produce}{l.quantity ? ` (${l.quantity})` : ""} · {l.lister}</option>)}</select></label>
          {chosen && <p>{n.seller}: {chosen.lister}{chosen.phone ? ` · ${chosen.phone}` : ""}</p>}
          <label>{n.note}<textarea rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></label>
          <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} disabled={busy} onClick={() => (listing ? setAsking(true) : setMessage({ tone: "bad", text: n.chooseFirst }))}>{n.match}</button>
        </>
      )}
      {message && <p role="status" className={styles.msg} data-tone={message.tone}>{message.text}</p>}
      <AdminConfirmDialog open={asking} title={n.confirmTitle} text={n.confirmText} yes={c.yes} no={c.no} onYes={run} onNo={() => setAsking(false)} />
    </div>
  );
}

export function NeedsAdmin({ lang, d, c, labels, rows, listings }: { lang: Locale; d: Dict; c: Common; labels: DataLabels; rows: StaffNeed[]; listings: StaffListing[] }) {
  const n = d.needs;
  const columns = (["product", "quantity", "buyer", "neededBy", "date"] as const).map((key) => ({ key, label: n.cols[key] }));
  const day = (v: string | null) => (v ? shortDate(lang, `${v.slice(0, 10)}T00:00:00Z`) : "-");
  const data = rows.map((r) => ({
    id: r.id,
    filter: r.status,
    status: { label: n.statuses[r.status as keyof Dict["needs"]["statuses"]] ?? r.status, tone: (r.status === "matched" ? "ok" : r.status === "open" ? "wait" : "bad") as "ok" | "bad" | "wait" },
    cells: { product: r.product, quantity: r.quantity ?? "-", buyer: r.buyer, neededBy: day(r.neededBy), date: day(r.createdAt) },
  }));
  return <AdminDataTable columns={columns} rows={data} labels={labels} filters={(["open", "matched", "closed", "withdrawn"] as const).map((s) => ({ value: s, label: n.statuses[s] }))} renderActions={(id) => <Match need={rows.find((r) => r.id === id)!} listings={listings} d={d} c={c} />} />;
}
