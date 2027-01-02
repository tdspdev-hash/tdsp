"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, Eye, MapPin, Search, X } from "lucide-react";
import type { FarmerGroupRow } from "@/lib/data/staff";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import mv from "../membership/Membership.module.css";
import { DistrictRecords } from "./DistrictRecords";
import styles from "./Farmers.module.css";

type D = Dictionary["staff"]["panel"]["farmers"];
type Region = { name: string; rows: FarmerGroupRow[]; districts: number; fa: number; fi: number; ga: number };
const sum = (rows: FarmerGroupRow[], k: "farmersActive" | "farmersInactive" | "groupsActive") => rows.reduce((t, r) => t + r[k], 0);

/**
 * Counts by region (a row or card each), the farmers-by-region bars. Opening a region lists its districts in
 * place, and an administrator can open a district to see its farmers and groups by name. Counts come from
 * staff_farmer_group_summary.
 */
export function FarmersOverview({ rows, d, canList }: { rows: FarmerGroupRow[]; d: D; canList: boolean }) {
  const u = d.ui;
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [district, setDistrict] = useState<FarmerGroupRow | null>(null);
  const name = (v: string | null) => v ?? d.unspecified;

  const regions: Region[] = useMemo(() => [...new Set(rows.map((r) => name(r.region)))].map((n) => {
    const list = rows.filter((r) => name(r.region) === n);
    return { name: n, rows: list, districts: new Set(list.map((r) => r.district).filter(Boolean)).size, fa: sum(list, "farmersActive"), fi: sum(list, "farmersInactive"), ga: sum(list, "groupsActive") };
  }).sort((a, b) => b.fa - a.fa || a.name.localeCompare(b.name)),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [rows, d.unspecified]);

  const q = query.trim().toLowerCase();
  const shown = regions.filter((r) => !q || r.name.toLowerCase().includes(q) || r.rows.some((x) => (x.district ?? "").toLowerCase().includes(q)));
  const max = Math.max(1, ...regions.map((r) => r.fa));
  const current = regions.find((r) => r.name === open);

  if (regions.length === 0) return <p className={mv.empty} role="status"><strong>{d.noRows}</strong></p>;

  return (
    <>
      {current && (
        <section className={styles.panel} aria-labelledby="fo-region">
          <div><button type="button" className={mv.act} onClick={() => (district ? setDistrict(null) : setOpen(null))}><ArrowLeft size={16} aria-hidden="true" />{d.list.back}</button></div>
          <h2 id="fo-region">{district ? `${name(district.district)}, ${current.name}` : current.name}</h2>
          {district ? <DistrictRecords key={`${district.regionId}-${district.districtId}`} regionId={district.regionId} districtId={district.districtId} d={d.list} /> : current.rows.length === 0 ? <p className={mv.muted}>{u.noDistricts}</p> : (
            <div className={styles.modalScroll}>
              <table className={styles.modalTable} aria-label={current.name}>
                <thead><tr><th scope="col">{d.district}</th><th scope="col">{d.cols.farmers}</th><th scope="col">{d.cols.inactive}</th><th scope="col">{d.cols.groups}</th></tr></thead>
                <tbody>{current.rows.map((x, i) => <tr key={i}><td>{canList ? <button type="button" className={mv.act} onClick={() => setDistrict(x)}>{name(x.district)}</button> : name(x.district)}</td><td className={styles.num}>{x.farmersActive}</td><td className={styles.num}>{x.farmersInactive}</td><td className={styles.num}>{x.groupsActive}</td></tr>)}</tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <div className={styles.layout} hidden={!!current}>
        <section className={styles.panel} aria-labelledby="fo-dist">
          <h2 id="fo-dist">{u.distTitle}</h2>
          <p className={styles.lead}>{u.distNote}</p>
          <div className={styles.searchRow} role="search">
            <Search className={styles.mag} size={18} aria-hidden="true" />
            <input type="search" aria-label={u.searchLabel} placeholder={u.searchPh} value={query} onChange={(e) => setQuery(e.target.value)} />
            {query && <button type="button" aria-label={u.clear} onClick={() => setQuery("")}><X size={18} aria-hidden="true" /></button>}
          </div>
          <p className={mv.summary} aria-live="polite">{u.showing.replace("{n}", String(shown.length)).replace("{total}", String(regions.length))}</p>
          {shown.length === 0 ? <div className={mv.empty}><strong>{u.noMatch}</strong></div> : (
            <>
              <div className={mv.tableCard}>
                <table className={mv.table} aria-label={u.distTitle}>
                  <thead><tr><th scope="col">{d.cols.region}</th><th scope="col">{d.cols.districts}</th><th scope="col">{d.cols.farmers}</th><th scope="col">{d.cols.inactive}</th><th scope="col">{d.cols.groups}</th><th scope="col">{d.cols.actions}</th></tr></thead>
                  <tbody>
                    {shown.map((r) => (
                      <tr key={r.name}>
                        <td><span className={styles.pinCell}><span className={styles.pin} aria-hidden="true"><MapPin size={16} /></span>{r.name}</span></td>
                        <td className={styles.num}>{r.districts}</td><td className={styles.num}>{r.fa}</td><td className={styles.num}>{r.fi}</td><td className={styles.num}>{r.ga}</td>
                        <td><button type="button" className={mv.act} style={{ whiteSpace: "nowrap" }} onClick={() => { setOpen(r.name); setDistrict(null); }}><Eye size={16} aria-hidden="true" />{u.viewDistricts}</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className={mv.records} aria-label={u.distTitle}>
                {shown.map((r) => (
                  <li key={r.name} className={mv.record}>
                    <div className={mv.recordTop}><span className={styles.pinCell}><span className={styles.pin} aria-hidden="true"><MapPin size={16} /></span>{r.name}</span></div>
                    <dl className={styles.cardStats}>
                      <div><dd>{r.districts}</dd><dt>{d.cols.districts}</dt></div>
                      <div><dd>{r.fa}</dd><dt>{u.activeShort}</dt></div>
                      <div><dd>{r.fi}</dd><dt>{u.inactiveShort}</dt></div>
                      <div><dd>{r.ga}</dd><dt>{u.groupsShort}</dt></div>
                    </dl>
                    <div className={mv.recordActions}><button type="button" className={mv.act} style={{ gridColumn: "1 / -1" }} onClick={() => { setOpen(r.name); setDistrict(null); }}><Eye size={16} aria-hidden="true" />{u.viewDistricts}</button></div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <section className={styles.panel} aria-labelledby="fo-bars">
          <h2 id="fo-bars">{u.barsTitle}</h2>
          <p className={styles.lead}>{u.barsNote}</p>
          <ul className={styles.bars} aria-label={u.barsLabel}>
            {regions.map((r) => (
              <li key={r.name} className={styles.bar}>
                <div><span>{r.name}</span><span className={styles.num}>{r.fa}</span></div>
                <div className={styles.track} role="img" aria-label={`${r.name}: ${r.fa}`}><div className={styles.fill} style={{ width: `${Math.round((r.fa / max) * 100)}%` }} /></div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
