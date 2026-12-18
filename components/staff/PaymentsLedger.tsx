"use client";

import { CheckCircle2, Hourglass, XCircle } from "lucide-react";
import type { StaffPayment } from "@/lib/data/staff";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import type { Locale } from "@/lib/i18n/config";
import { AdminDataTable, type DataLabels } from "./DataTable";
import { PaymentDetail } from "./PaymentDetail";
import styles from "./Staff.module.css";
import { DashboardStats } from "./dashboard/DashboardStatCard";

type PD = Dictionary["staff"]["membership"]["payment"];
type D = Dictionary["staff"]["panel"]["payments"];
const SHOWN_MAX = 500;
const tzs = (n: number) => `TSh ${n.toLocaleString("en-US")}`;

/** Totals by status, then one searchable, filterable list. Every figure is summed from the payments the database returned; nothing is estimated. */
export function PaymentsLedger({ rows, history, lang, d, pd, labels }: { rows: StaffPayment[]; history: boolean; lang: Locale; d: D; pd: PD; labels: DataLabels }) {
  const by = (s: StaffPayment["status"]) => rows.filter((r) => r.status === s);
  const sum = (list: StaffPayment[]) => list.reduce((t, r) => t + r.amount, 0);
  const waiting = by("submitted"), verified = by("verified"), rejected = by("rejected");
  const kind = (r: StaffPayment) => (r.plan ? `${pd.kinds.package}: ${r.category ? pd.cats[r.category as keyof typeof pd.cats] ?? r.category : ""}` : pd.kinds.joining);
  const day = (iso: string) => (iso ? new Intl.DateTimeFormat(lang === "sw" ? "sw-TZ" : "en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Africa/Dar_es_Salaam" }).format(new Date(iso)) : "-");
  const data = rows.map((r) => ({
    id: r.id,
    filter: r.status,
    status: { label: d.statusLabels[r.status], tone: (r.status === "verified" ? "ok" : r.status === "rejected" ? "bad" : "wait") as "ok" | "bad" | "wait" },
    cells: { person: r.name || "-", number: r.memberNumber ?? pd.noNumber, kind: kind(r), amount: r.amount.toLocaleString("en-US"), paid: day(r.paidOn), reference: r.reference },
  }));
  return (
    <>
      <section aria-labelledby="pay-sum">
        <h2 id="pay-sum" className={styles.srOnly}>{d.summaryTitle}</h2>
        <DashboardStats label={d.summaryTitle} money stats={[
          { key: "w", Icon: Hourglass, label: d.waiting, value: tzs(sum(waiting)), note: d.countNote.replace("{n}", String(waiting.length)) },
          ...(history ? [
            { key: "v", Icon: CheckCircle2, label: d.verified, value: tzs(sum(verified)), note: d.countNote.replace("{n}", String(verified.length)) },
            { key: "r", Icon: XCircle, label: d.rejected, value: String(rejected.length), note: d.countNote.replace("{n}", String(rejected.length)) },
          ] : []),
        ]} />
      </section>
      <section className={styles.section} aria-labelledby="pay-ledger" data-testid="payment-queue">
        <h2 id="pay-ledger">{d.ledgerTitle}</h2>
        <p className={styles.muted}>{d.ledgerNote}</p>
        {!history && <p className={styles.msg} data-tone="bad" role="status">{d.historyMissing}</p>}
        {history && rows.length >= SHOWN_MAX && <p className={styles.muted}>{d.limitNote.replace("{n}", String(SHOWN_MAX))}</p>}
        {rows.length === 0 ? <p>{history ? d.none : pd.queueNone}</p> : (
          <AdminDataTable
            columns={(["person", "number", "kind", "amount", "paid", "reference"] as const).map((key) => ({ key, label: d.cols[key] }))}
            rows={data}
            labels={labels}
            filters={(["submitted", "verified", "rejected"] as const).filter((s) => history || s === "submitted").map((v) => ({ value: v, label: d.statusLabels[v] }))}
            modalTitle={(id) => rows.find((r) => r.id === id)?.name || d.detailsTitle}
            renderActions={(id) => { const row = rows.find((r) => r.id === id); return row ? <PaymentDetail row={row} d={d} pd={pd} lang={lang} /> : null; }}
          />
        )}
      </section>
    </>
  );
}
