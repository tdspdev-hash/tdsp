"use client";

import { Fragment, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { AdminModal } from "./Modal";
import styles from "./Staff.module.css";

export type DataRow = { id: string; cells: Record<string, string>; status?: { label: string; tone: "ok" | "bad" | "wait" }; filter?: string; /** The row opens this page instead of expanding. */ href?: string };
export type DataLabels = { searchLabel: string; search: string; filterLabel: string; all: string; summary: string; empty: string; list: string; previous: string; next: string; page: string; actions: string; open: string; close: string; status: string };
type Props = { columns: { key: string; label: string }[]; rows: DataRow[]; labels: DataLabels; filters?: { value: string; label: string }[]; pageSize?: number; renderActions?: (id: string) => React.ReactNode; /** When given, Open shows the actions in a modal (titled by this function) instead of inside the row. */ modalTitle?: (id: string) => string };

/** Search, filter and pagination over rows already read from the database. Cards on phones, a table from 1000px. */
export function AdminDataTable({ columns, rows, labels: l, filters, pageSize = 10, renderActions, modalTitle }: Props) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const q = query.trim().toLowerCase();
  const found = rows.filter((r) => (filter === "all" || r.filter === filter) && (!q || Object.values(r.cells).some((v) => v.toLowerCase().includes(q))));
  const pages = Math.max(1, Math.ceil(found.length / pageSize));
  const current = Math.min(page, pages);
  const shown = found.slice((current - 1) * pageSize, current * pageSize);
  const badge = (r: DataRow) => r.status && <span className={styles.badge} data-tone={r.status.tone}>{r.status.label}</span>;
  const toggle = ({ id, href }: DataRow) => href ? <Link href={href} className={styles.btn}>{l.open}<span className={styles.srOnly}> {rows.find((r) => r.id === id)?.cells[columns[0].key]}</span></Link> : renderActions && (
    <button type="button" className={styles.btn} aria-haspopup={modalTitle ? "dialog" : undefined} aria-expanded={modalTitle ? undefined : open === id} onClick={() => setOpen(open === id ? null : id)}>{!modalTitle && open === id ? l.close : l.open}</button>
  );
  const hasActions = Boolean(renderActions) || rows.some((r) => r.href);
  const hasStatus = rows.some((r) => r.status);

  return (
    <>
      <form className={styles.filters} role="search" onSubmit={(e) => e.preventDefault()}>
        <label>{l.searchLabel}<span className={styles.searchBox}><Search size={18} aria-hidden="true" /><input type="search" value={query} placeholder={l.search} onChange={(e) => { setQuery(e.target.value); setPage(1); }} /></span></label>
        {filters && <label>{l.filterLabel}<select value={filter} onChange={(e) => { setFilter(e.target.value); setPage(1); }}><option value="all">{l.all}</option>{filters.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}</select></label>}
      </form>
      <p className={styles.summary} aria-live="polite">{l.summary.replace("{n}", String(found.length)).replace("{total}", String(rows.length))}</p>
      {shown.length === 0 ? <p className={styles.empty}>{l.empty}</p> : (
        <>
          <ul className={styles.cards} aria-label={l.list}>
            {shown.map((r) => (
              <li key={r.id} className={styles.item}>
                {badge(r)}
                <dl>{columns.map((c) => <Fragment key={c.key}><dt>{c.label}</dt><dd>{r.cells[c.key]}</dd></Fragment>)}</dl>
                {toggle(r)}
                {!modalTitle && open === r.id && renderActions?.(r.id)}
              </li>
            ))}
          </ul>
          <div className={styles.tableWrap}>
            <table aria-label={l.list}>
              <thead><tr>{columns.map((c) => <th key={c.key}>{c.label}</th>)}{hasStatus && <th>{l.status}</th>}{hasActions && <th>{l.actions}</th>}</tr></thead>
              <tbody>
                {shown.map((r) => (
                  <Fragment key={r.id}>
                    <tr>{columns.map((c) => <td key={c.key}>{r.cells[c.key]}</td>)}{hasStatus && <td>{badge(r)}</td>}{hasActions && <td>{toggle(r)}</td>}</tr>
                    {!modalTitle && open === r.id && <tr><td colSpan={columns.length + (hasStatus ? 1 : 0) + 1}>{renderActions?.(r.id)}</td></tr>}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {modalTitle && <AdminModal open={open !== null} title={open ? modalTitle(open) : ""} closeLabel={l.close} onClose={() => setOpen(null)}>{open && renderActions?.(open)}</AdminModal>}
      {pages > 1 && (
        <nav className={styles.pager} aria-label={l.page}>
          <button type="button" className={styles.btn} disabled={current === 1} onClick={() => setPage(current - 1)}>{l.previous}</button>
          <span>{l.page} {current} / {pages}</span>
          <button type="button" className={styles.btn} disabled={current === pages} onClick={() => setPage(current + 1)}>{l.next}</button>
        </nav>
      )}
    </>
  );
}
