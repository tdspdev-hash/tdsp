"use client";

import { useState } from "react";
import { MoreVertical } from "lucide-react";
import styles from "./Preview.module.css";

export type Col<T> = { key: string; label: string; render: (row: T) => React.ReactNode };

/** One list, two treatments: a real table from 860px up, stacked cards below (never a squeezed table on a phone). */
export function DataList<T extends { id: string }>({ rows, cols, actions, empty, caption }: { rows: T[]; cols: Col<T>[]; actions?: (row: T) => React.ReactNode; empty: string; caption: string }) {
  if (rows.length === 0) return <p className={styles.empty}>{empty}</p>;
  const [first, ...rest] = cols;
  return (
    <>
      <div className={styles.desk}>
        <table className={styles.table}>
          <caption className={styles.srOnly}>{caption}</caption>
          <thead><tr>{cols.map((c) => <th key={c.key} scope="col">{c.label}</th>)}{actions && <th scope="col" aria-label="Actions" />}</tr></thead>
          <tbody>{rows.map((r) => <tr key={r.id}>{cols.map((c) => <td key={c.key}>{c.render(r)}</td>)}{actions && <td>{actions(r)}</td>}</tr>)}</tbody>
        </table>
      </div>
      <div className={styles.mob}>
        {rows.map((r) => (
          <article key={r.id} className={styles.rec}>
            <div className={styles.row}><h4>{first.render(r)}</h4>{actions && actions(r)}</div>
            <p>{rest.map((c) => <span key={c.key}><b style={{ fontWeight: 600 }}>{c.label}: </b>{c.render(r)}</span>)}</p>
          </article>
        ))}
      </div>
    </>
  );
}

/** The "more" menu: opens a small list of actions; Escape or choosing one closes it. */
export function MoreMenu({ label, items }: { label: string; items: { label: string; onClick: () => void }[] }) {
  const [open, setOpen] = useState(false);
  return (
    <span className={styles.moreWrap} onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false); }}>
      <button type="button" className={styles.icon} aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}><MoreVertical size={18} aria-hidden="true" /></button>
      {open && <div className={styles.menu} role="menu">{items.map((i) => <button key={i.label} type="button" role="menuitem" onClick={() => { setOpen(false); i.onClick(); }}>{i.label}</button>)}</div>}
    </span>
  );
}
