import { Download } from "lucide-react";
import styles from "@/components/staff/Staff.module.css";
import { AdminErrorState, AdminNotice, AdminPageHeader } from "@/components/staff/ui";
import { getReport } from "@/lib/data/staff";
import { staffMetadata, staffPage } from "@/lib/staff/page";

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ from?: string; to?: string }> };
export const generateMetadata = ({ params }: Props) => staffMetadata(params, "reports");

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const cell = (v: string | number) => `"${String(v).replace(/"/g, '""').replace(/^([=+\-@])/, "'$1")}"`; // no spreadsheet formulas

/** A report runs only when a period is submitted (the database logs each one). CSV is built from the same figures. */
export default async function StaffReports({ params, searchParams }: Props) {
  const { s, p, header } = await staffPage(params, "reports");
  const d = p.reports;
  const { from = "", to = "" } = await searchParams;
  const asked = from !== "" || to !== "";
  const valid = DATE.test(from) && DATE.test(to) && from <= to;
  const result = asked && valid ? await getReport(from, to) : null;

  const rows: [string, number][] = [];
  if (result?.kind === "allowed") {
    for (const [key, label] of Object.entries(d.names)) {
      const v = result.value[key];
      if (typeof v === "number") rows.push([label, v]);
      else if (v && typeof v === "object") {
        const parts = Object.entries(v as Record<string, number>);
        if (!parts.length) rows.push([label, 0]);
        for (const [part, n] of parts) rows.push([`${label}: ${p.requests.types[part as keyof typeof p.requests.types] ?? part}`, n]);
      }
    }
  }
  const csv = [[d.measure, d.value], ...rows].map((r) => r.map(cell).join(",")).join("\r\n");

  return (
    <>
      <AdminPageHeader {...header} />
      <form className={styles.filters} method="get">
        <label>{d.from}<input type="date" name="from" defaultValue={from} required /></label>
        <label>{d.to}<input type="date" name="to" defaultValue={to} required /></label>
        <button type="submit" className={`${styles.btn} ${styles.btnPrimary}`}>{d.run}</button>
      </form>
      <p className={styles.summary}>{d.hint}</p>
      {asked && !valid && <p className={styles.empty} role="alert">{d.invalid}</p>}
      {result?.kind === "forbidden" && <p className={styles.empty} role="alert">{p.forbidden} {p.needs} reports.export</p>}
      {result?.kind === "error" && <AdminErrorState text={s.loadError} retry={s.retry} />}
      {result?.kind === "allowed" && (
        <section className={styles.card}>
          <h2>{from} - {to}</h2>
          <ul className={styles.rows}>{rows.map(([k, n]) => <li key={k}><span>{k}</span><strong>{n}</strong></li>)}</ul>
          <div className={styles.actions}><a href={`data:text/csv;charset=utf-8,${encodeURIComponent("﻿" + csv)}`} download={`tdsp-report-${from}-${to}.csv`}><Download size={18} aria-hidden="true" />{d.download}</a></div>
        </section>
      )}
      <AdminNotice title={p.waitingTitle} items={Object.values(d.waiting)} />
    </>
  );
}
