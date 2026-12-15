"use client";

import type { FarmerGroupRow } from "@/lib/data/staff";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { AdminDataTable, type DataLabels } from "./DataTable";
import styles from "./Staff.module.css";

type D = Dictionary["staff"]["panel"]["farmers"];
const add = (t: number, n: number) => t + n;

/** Counts by region (a row each), with the districts of a region in a modal. Counts only: the tables hold no names or contacts. */
export function FarmersAdmin({ rows, d, labels }: { rows: FarmerGroupRow[]; d: D; labels: DataLabels }) {
  const name = (v: string | null) => v ?? d.unspecified;
  const regions = [...new Set(rows.map((r) => name(r.region)))].map((region) => {
    const list = rows.filter((r) => name(r.region) === region);
    return { region, list, districts: new Set(list.map((r) => r.district).filter(Boolean)).size, fa: list.map((r) => r.farmersActive).reduce(add, 0), fi: list.map((r) => r.farmersInactive).reduce(add, 0), ga: list.map((r) => r.groupsActive).reduce(add, 0) };
  });
  if (regions.length === 0) return <p className={styles.empty}>{d.noRows}</p>;
  const data = regions.map((r) => ({ id: r.region, cells: { region: r.region, districts: String(r.districts), farmers: String(r.fa), inactive: String(r.fi), groups: String(r.ga) } }));
  return (
    <AdminDataTable
      columns={(["region", "districts", "farmers", "inactive", "groups"] as const).map((key) => ({ key, label: d.cols[key] }))}
      rows={data}
      labels={labels}
      modalTitle={(id) => id}
      renderActions={(id) => {
        const r = regions.find((x) => x.region === id);
        if (!r) return null;
        return (
          <div className={styles.tableWrap} style={{ display: "block" }}>
            <table aria-label={id}>
              <thead><tr><th>{d.district}</th><th>{d.cols.farmers}</th><th>{d.cols.inactive}</th><th>{d.cols.groups}</th></tr></thead>
              <tbody>{r.list.map((x, i) => <tr key={i}><td>{name(x.district)}</td><td>{x.farmersActive}</td><td>{x.farmersInactive}</td><td>{x.groupsActive}</td></tr>)}</tbody>
            </table>
          </div>
        );
      }}
    />
  );
}
