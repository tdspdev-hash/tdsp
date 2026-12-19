"use client";

import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Inbox } from "lucide-react";
import styles from "./DataTable.module.css";

export type Column<T> = {
  key: string;
  label: string;
  align?: "left" | "center" | "right";
  /** Makes the header a sort button; the value is sent to onChange as `sort`. */
  sortKey?: string;
  render: (row: T) => React.ReactNode;
};
export type TableLabels = {
  list: string; empty: string; error: string; retry: string; loading: string; summary: string; /** "Showing {from}-{to} of {total}" */ rowsPerPage: string; previous: string; next: string; first: string; last: string; pageOf: string; /** "Page {page} of {pages}" */ sortedBy: string;
};
export type TableChange = { page?: number; size?: number; sort?: string; dir?: "asc" | "desc" };

type Props<T> = {
  columns: Column<T>[];
  rows: T[];
  rowId: (row: T) => string;
  /** The whole result size known to the server; paging, sorting, search and filters all happen there. */
  total: number;
  page: number;
  pageSize: number;
  pageSizes: readonly number[];
  sort?: { key: string; dir: "asc" | "desc" };
  labels: TableLabels;
  /** One card per row for phones and tablets. */
  card: (row: T) => React.ReactNode;
  onChange: (c: TableChange) => void;
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
  onRowOpen?: (row: T) => void;
};

/**
 * TDSP's shared admin table. It never holds the full data set: the page owner passes one page of rows plus the total and handles
 * onChange (page, size, sort) by asking the server again. Table from 1200px, cards below. Search and filters live in the page's toolbar.
 */
export function DataTable<T>({ columns, rows, rowId, total, page, pageSize, pageSizes, sort, labels: l, card, onChange, loading, error, onRetry, onRowOpen }: Props<T>) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, pages);
  const from = total === 0 ? 0 : (current - 1) * pageSize + 1;
  const to = Math.min(total, current * pageSize);
  const t = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k]));

  const body = error ? (
    <div className={styles.state} role="alert"><strong>{l.error}</strong>{onRetry && <button type="button" className={styles.btn} onClick={onRetry}>{l.retry}</button>}</div>
  ) : rows.length === 0 && !loading ? (
    <div className={styles.state}><Inbox size={30} aria-hidden="true" /><strong>{l.empty}</strong></div>
  ) : (
    <>
      <ul className={styles.cards} aria-label={l.list}>
        {rows.map((r) => (
          <li key={rowId(r)}>
            <button type="button" className={styles.cardBtn} onClick={() => onRowOpen?.(r)}>{card(r)}<ChevronRight size={20} className={styles.chev} aria-hidden="true" /></button>
          </li>
        ))}
      </ul>
      <div className={styles.wrap}>
        <table className={styles.table} aria-label={l.list}>
          <thead>
            <tr>
              {columns.map((c) => {
                const active = sort && c.sortKey && sort.key === c.sortKey;
                return (
                  <th key={c.key} scope="col" data-align={c.align} aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}>
                    {c.sortKey ? (
                      <button type="button" className={styles.sortBtn} onClick={() => onChange({ sort: c.sortKey, dir: active && sort.dir === "desc" ? "asc" : "desc", page: 1 })}>
                        {c.label}{active && (sort.dir === "asc" ? <ArrowUp size={13} aria-hidden="true" /> : <ArrowDown size={13} aria-hidden="true" />)}
                      </button>
                    ) : c.label}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>{rows.map((r) => <tr key={rowId(r)}>{columns.map((c) => <td key={c.key} data-align={c.align}>{c.render(r)}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </>
  );

  return (
    <div className={styles.root} data-loading={loading ? "true" : undefined} aria-busy={loading ? "true" : undefined}>
      {loading && <div className={styles.bar} role="status" aria-label={l.loading} />}
      {body}
      {!error && (
        <nav className={styles.pager} aria-label={l.list}>
          <p className={styles.range} aria-live="polite">{t(l.summary, { from, to, total })}</p>
          <label className={styles.size}>{l.rowsPerPage}
            <select value={pageSize} onChange={(e) => onChange({ size: Number(e.target.value), page: 1 })}>{pageSizes.map((n) => <option key={n} value={n}>{n}</option>)}</select>
          </label>
          <div className={styles.steps}>
            <button type="button" className={styles.btn} disabled={current <= 1} aria-label={l.first} onClick={() => onChange({ page: 1 })}><ChevronsLeft size={16} aria-hidden="true" /></button>
            <button type="button" className={styles.btn} disabled={current <= 1} onClick={() => onChange({ page: current - 1 })}><ChevronLeft size={16} aria-hidden="true" /><span>{l.previous}</span></button>
            <span className={styles.page}>{t(l.pageOf, { page: current, pages })}</span>
            <button type="button" className={`${styles.btn} ${styles.next}`} disabled={current >= pages} onClick={() => onChange({ page: current + 1 })}><span>{l.next}</span><ChevronRight size={16} aria-hidden="true" /></button>
            <button type="button" className={styles.btn} disabled={current >= pages} aria-label={l.last} onClick={() => onChange({ page: pages })}><ChevronsRight size={16} aria-hidden="true" /></button>
          </div>
        </nav>
      )}
    </div>
  );
}
