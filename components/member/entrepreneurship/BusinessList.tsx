"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BriefcaseBusiness, Pencil, Plus, Search } from "lucide-react";
import { placeOf } from "@/lib/entrepreneurship/place";
import { VERIFICATION_STATUSES, isLocked, type Business, type VerificationStatus } from "@/lib/entrepreneurship/config";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import type { ReferenceData } from "@/lib/data/businesses";
import { shortDate } from "../membership/format";
import { memberPath } from "../sections";
import { VerificationBadge } from "./VerificationBadge";
import styles from "./Entrepreneurship.module.css";

type Dict = Dictionary["portal"]["entrepreneurship"];

/** The member's own businesses: search by name or activity, filter by verification status. Cards stack on phones and sit two across from 900px. */
export function BusinessList({ lang, dict, rows, reference }: { lang: Locale; dict: Dict; rows: Business[]; reference: ReferenceData }) {
  const l = dict.list;
  const base = `${memberPath(lang, "entrepreneurship")}`;
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<VerificationStatus | "all">("all");
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((b) => (status === "all" || b.verification_status === status) && (!q || `${b.business_name} ${b.industry ?? ""}`.toLowerCase().includes(q)));
  }, [rows, query, status]);

  if (rows.length === 0) {
    return (
      <div className={styles.empty} role="status">
        <BriefcaseBusiness size={36} aria-hidden="true" /><strong>{l.emptyTitle}</strong><p>{l.emptyText}</p>
        <Link href={`${base}/register`} className={styles.btnGold}><Plus size={18} aria-hidden="true" />{dict.menu.register}</Link>
      </div>
    );
  }
  return (
    <>
      <div className={styles.filters}>
        <label className={styles.search}>
          <span className={styles.srOnly}>{l.searchLabel}</span>
          <Search size={20} aria-hidden="true" />
          <input type="search" value={query} placeholder={l.search} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <div className={styles.select}>
          <label htmlFor="biz-status">{l.statusLabel}</label>
          <select id="biz-status" value={status} onChange={(e) => setStatus(e.target.value as VerificationStatus | "all")}>
            <option value="all">{l.all}</option>
            {VERIFICATION_STATUSES.map((s) => <option key={s} value={s}>{dict.status[s]}</option>)}
          </select>
        </div>
      </div>
      <p className={styles.summary} data-testid="biz-summary">{l.summary.replace("{n}", String(filtered.length)).replace("{total}", String(rows.length))}</p>
      {filtered.length === 0 ? (
        <div className={styles.empty} role="status">
          <Search size={36} aria-hidden="true" /><strong>{l.noMatchTitle}</strong><p>{l.noMatchText}</p>
          <button type="button" className={styles.btnOutline} onClick={() => { setQuery(""); setStatus("all"); }}>{l.clear}</button>
        </div>
      ) : (
        <ul className={styles.cards} aria-label={l.listLabel} data-testid="biz-cards">
          {filtered.map((b) => (
            <li key={b.id} className={styles.bizCard}>
              <div className={styles.bizHead}>
                <h3>{b.business_name}</h3>
                <VerificationBadge status={b.verification_status} label={dict.status[b.verification_status]} />
              </div>
              <dl className={styles.facts}>
                <div><dt>{dict.fields.business_type}</dt><dd>{b.business_type ? dict.types[b.business_type] : l.notProvided}</dd></div>
                <div><dt>{dict.fields.industry}</dt><dd>{b.industry ?? l.notProvided}</dd></div>
                <div><dt>{l.location}</dt><dd>{placeOf(b, reference) || l.notProvided}</dd></div>
                <div><dt>{dict.fields.registration_type}</dt><dd>{dict.regType[b.registration_type]}</dd></div>
                <div><dt>{l.updated}</dt><dd>{shortDate(lang, b.updated_at)}</dd></div>
              </dl>
              <div className={styles.cardActions}>
                <Link className={styles.btnOutline} href={`${base}/businesses/${b.id}`}>{l.view}<span className={styles.srOnly}> {b.business_name}</span></Link>
                {!isLocked(b.verification_status) && <Link className={styles.btnOutline} href={`${base}/businesses/${b.id}/edit`}><Pencil size={16} aria-hidden="true" />{l.edit}<span className={styles.srOnly}> {b.business_name}</span></Link>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
