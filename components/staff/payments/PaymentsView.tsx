"use client";

import { useMemo, useState } from "react";
import { CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Clock, FileSearch, Receipt, Search, SlidersHorizontal, UsersRound, XCircle } from "lucide-react";
import type { StaffPayment } from "@/lib/data/staff";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import type { Locale } from "@/lib/i18n/config";
import { DashboardStatCard } from "../dashboard/DashboardStatCard";
import { ListSelect } from "../membership/ListSelect";
import { Sheet } from "../membership/Sheet";
import mv from "../membership/Membership.module.css";
import ag from "../agents/Agents.module.css";
import { PaymentReview } from "./PaymentReview";
import px from "./Payments.module.css";

type PD = Dictionary["staff"]["membership"]["payment"];
type P = Dictionary["staff"]["panel"]["payments"];
type Tab = "all" | "submitted" | "verified" | "rejected";
const tzs = (n: number) => `TSh ${n.toLocaleString("en-US")}`;
const sum = (l: StaffPayment[]) => l.reduce((t, r) => t + r.amount, 0);

/** KPI figures, status tabs, search and filters, the receipt table (cards on small screens) and the review dialog. Every figure is counted from the payments the database returned. */
export function PaymentsView({ rows, history, lang, p, pd }: { rows: StaffPayment[]; history: boolean; lang: Locale; p: P; pd: PD }) {
  const u = p.ui;
  const [tab, setTab] = useState<Tab>("all");
  const [q, setQ] = useState("");
  const [type, setType] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [size, setSize] = useState(10);
  const [page, setPage] = useState(0);
  const [openId, setOpenId] = useState<string | null>(null);

  const by = (s: StaffPayment["status"]) => rows.filter((r) => r.status === s);
  const waiting = by("submitted"), verified = by("verified"), rejected = by("rejected");
  const day = (iso: string) => (iso ? new Intl.DateTimeFormat(lang === "sw" ? "sw-TZ" : "en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Africa/Dar_es_Salaam" }).format(new Date(iso)) : "-");
  const kind = (r: StaffPayment) => (r.plan ? `${pd.kinds.package}${r.category ? `: ${pd.cats[r.category as keyof typeof pd.cats] ?? r.category}` : ""}` : pd.kinds.joining);
  const fmt = { day, kind, tzs };
  const tone = (s: StaffPayment["status"]) => (s === "verified" ? "ok" : s === "rejected" ? "bad" : "wait");
  const pill = (r: StaffPayment) => <span className={mv.pill} data-tone={tone(r.status)}>{p.statusLabels[r.status]}</span>;
  const count = (t: Tab) => (t === "all" ? rows.length : by(t).length);
  const tabs: { key: Tab; label: string }[] = [
    { key: "all", label: u.tabAll }, { key: "submitted", label: u.tabPending },
    ...(history ? [{ key: "verified" as const, label: u.tabVerified }, { key: "rejected" as const, label: u.tabRejected }] : []),
  ];

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (tab !== "all" && r.status !== tab) return false;
      if (type === "joining" && r.plan) return false;
      if (type === "package" && !r.plan) return false;
      if (from && (!r.paidOn || r.paidOn.slice(0, 10) < from)) return false;
      if (to && (!r.paidOn || r.paidOn.slice(0, 10) > to)) return false;
      if (!needle) return true;
      return [r.name, r.memberNumber ?? "", r.reference, String(r.amount)].some((v) => v.toLowerCase().includes(needle));
    });
  }, [rows, tab, q, type, from, to]);
  const filtering = q !== "" || type !== "all" || from !== "" || to !== "";
  const active = (type !== "all" ? 1 : 0) + (from ? 1 : 0) + (to ? 1 : 0);
  const pages = Math.max(1, Math.ceil(list.length / size));
  const cur = Math.min(page, pages - 1);
  const slice = list.slice(cur * size, cur * size + size);
  const reset = () => { setQ(""); setType("all"); setFrom(""); setTo(""); setPage(0); };
  const sel = rows.find((r) => r.id === openId) ?? null;
  const typeOptions = [{ value: "all", label: u.typeAll }, { value: "joining", label: u.typeJoining }, { value: "package", label: u.typePackage }];
  const note = (n: number) => u.nPayments.replace("{n}", String(n));

  return (
    <>
      <section aria-labelledby="pay-sum">
        <h2 id="pay-sum" className={px.top} style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>{u.kpiLabel}</h2>
        <ul className={px.kpis} aria-label={u.kpiLabel}>
          <li><DashboardStatCard Icon={Clock} tone="gold" label={u.kPending} value={tzs(sum(waiting))} note={note(waiting.length)} /></li>
          {history && <li><DashboardStatCard Icon={CheckCircle2} tone="green" label={u.kVerified} value={tzs(sum(verified))} note={note(verified.length)} /></li>}
          {history && <li><DashboardStatCard Icon={XCircle} tone="red" label={u.kRejected} value={String(rejected.length)} note={note(rejected.length)} /></li>}
          <li><DashboardStatCard Icon={Receipt} tone="blue" label={u.kTotal} value={String(rows.length)} note={u.allReceipts} /></li>
        </ul>
      </section>

      <section className={px.panel} aria-labelledby="pay-ledger" data-testid="payment-queue">
        <div className={px.panelHead}>
          <span className={px.panelIcon} aria-hidden="true"><UsersRound size={24} /></span>
          <div><h2 id="pay-ledger">{u.sectionTitle}</h2><p>{p.ledgerNote}</p></div>
        </div>
        {!history && <p className={mv.summary} role="status" style={{ color: "#8a5a00" }}>{p.historyMissing}</p>}

        {rows.length === 0 ? (
          <div className={px.emptyBox}><FileSearch size={56} aria-hidden="true" /><strong>{u.emptyTitle}</strong><span>{u.emptyText}</span></div>
        ) : (
          <>
            <div className={ag.tabs} role="group" aria-label={u.sectionTitle}>
              {tabs.map((t) => <button key={t.key} type="button" aria-pressed={tab === t.key} onClick={() => { setTab(t.key); setPage(0); }}>{t.label} ({count(t.key)})</button>)}
            </div>
            <div className={px.searchRow} role="search" aria-label={u.searchLabel}>
              <label className={mv.search}><span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>{u.searchLabel}</span>
                <Search size={18} aria-hidden="true" />
                <input type="search" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} placeholder={u.searchPh} />
              </label>
              <button type="button" className={px.filterBtn} aria-expanded={showFilters} aria-controls="pay-filters" aria-label={u.filters} onClick={() => setShowFilters((v) => !v)}>
                <SlidersHorizontal size={18} aria-hidden="true" />{active > 0 && <span className={px.dot} aria-hidden="true" />}
              </button>
            </div>
            {showFilters && (
              <div className={px.filters} id="pay-filters" role="group" aria-label={u.filtersLabel}>
                <ListSelect label={u.type} value={type} options={typeOptions} placeholder={u.typeAll} onChange={(v) => { setType(v); setPage(0); }} />
                <label className={mv.field}><span>{u.paidFrom}</span><input type="date" value={from} max={to || undefined} onChange={(e) => { setFrom(e.target.value); setPage(0); }} /></label>
                <label className={mv.field}><span>{u.paidTo}</span><input type="date" value={to} min={from || undefined} onChange={(e) => { setTo(e.target.value); setPage(0); }} /></label>
              </div>
            )}
            <p className={mv.summary} aria-live="polite">
              {list.length === 0 ? u.showing.replace("{from}", "0").replace("{to}", "0").replace("{total}", "0") : u.showing.replace("{from}", String(cur * size + 1)).replace("{to}", String(cur * size + slice.length)).replace("{total}", String(list.length))}
              {filtering && <> · <button type="button" className={mv.reset} style={{ display: "inline", padding: 0, border: 0, background: "none", color: "var(--color-brand-dark)", font: "inherit", fontWeight: 800, cursor: "pointer", textDecoration: "underline" }} onClick={reset}>{u.reset}</button></>}
            </p>

            {list.length === 0 ? <div className={mv.empty}><strong>{u.noMatch}</strong><span>{u.noMatchHint}</span></div> : (
              <>
                <div className={mv.tableCard}>
                  <table className={mv.table} aria-label={u.sectionTitle}>
                    <thead><tr>
                      <th scope="col">{u.colMember}</th><th scope="col">{u.colType}</th><th scope="col">{u.colAmount}</th><th scope="col">{u.colRef}</th>
                      <th scope="col">{u.colPaid}</th><th scope="col">{u.colSubmitted}</th><th scope="col">{u.colStatus}</th><th scope="col">{u.colAction}</th>
                    </tr></thead>
                    <tbody>
                      {slice.map((r) => (
                        <tr key={r.id}>
                          <td><div className={mv.who}><span className={ag.initials} aria-hidden="true">{(r.name || "?").trim().slice(0, 1).toUpperCase()}</span><div><strong>{r.name || "-"}</strong><small>{r.memberNumber ?? pd.noNumber}</small></div></div></td>
                          <td>{kind(r)}</td>
                          <td className={px.amount}>{tzs(r.amount)}</td>
                          <td className={mv.ref}>{r.reference || "-"}</td>
                          <td style={{ whiteSpace: "nowrap" }}>{day(r.paidOn)}</td>
                          <td style={{ whiteSpace: "nowrap" }}>{day(r.createdAt)}</td>
                          <td>{pill(r)}</td>
                          <td><div className={mv.actions}><button type="button" className={`${mv.act} ${r.status === "submitted" ? mv.primary : ""}`} onClick={() => setOpenId(r.id)}>{r.status === "submitted" ? u.review : u.view}</button></div></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <ul className={mv.records} aria-label={u.sectionTitle}>
                  {slice.map((r) => (
                    <li key={r.id} className={mv.record}>
                      <div className={ag.cardTop}>
                        <span className={ag.initials} aria-hidden="true">{(r.name || "?").trim().slice(0, 1).toUpperCase()}</span>
                        <span><strong>{r.name || "-"}</strong><small className={px.sub}>{kind(r)}</small></span>
                        {pill(r)}
                      </div>
                      <ul className={mv.meta}>
                        <li><Receipt size={16} aria-hidden="true" /><b className={px.amount}>{tzs(r.amount)}</b></li>
                        <li><FileSearch size={16} aria-hidden="true" />{r.reference || "-"}</li>
                        <li><CalendarDays size={16} aria-hidden="true" />{u.colPaid}: {day(r.paidOn)}</li>
                      </ul>
                      <button type="button" className={`${mv.act} ${r.status === "submitted" ? mv.primary : ""}`} onClick={() => setOpenId(r.id)}>{r.status === "submitted" ? u.review : u.view}</button>
                    </li>
                  ))}
                </ul>
                <div className={mv.pager}>
                  <label style={{ display: "flex", alignItems: "center", gap: 8 }}>{u.rows}
                    <select value={size} onChange={(e) => { setSize(Number(e.target.value)); setPage(0); }}>{[10, 25, 50].map((n) => <option key={n} value={n}>{n}</option>)}</select>
                  </label>
                  <div>
                    <button type="button" aria-label={u.prev} disabled={cur === 0} onClick={() => setPage(cur - 1)}><ChevronLeft size={18} aria-hidden="true" /></button>
                    <span className={mv.current} aria-label={u.page.replace("{n}", String(cur + 1)).replace("{total}", String(pages))}>{cur + 1}</span>
                    <button type="button" aria-label={u.next} disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)}><ChevronRight size={18} aria-hidden="true" /></button>
                  </div>
                </div>
              </>
            )}
          </>
        )}
      </section>

      <Sheet open={sel !== null} wide title={u.reviewTitle} subtitle={sel ? sel.name : undefined} closeLabel={u.close} onClose={() => setOpenId(null)}>
        {sel && <PaymentReview row={sel} p={p} pd={pd} f={fmt} onClose={() => setOpenId(null)} />}
      </Sheet>
    </>
  );
}
