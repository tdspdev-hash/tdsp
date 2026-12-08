"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Clock, Eye, FileText, Plus, Search, XCircle } from "lucide-react";
import { shortDate } from "@/components/member/membership/format";
import { RequestForm } from "./RequestForm";
import { StatusBadge } from "./StatusBadge";
import styles from "./Requests.module.css";
import { countStats, filterRequests, groupOf, pageCount, SERVICE_TYPES, STATUS_GROUPS, type ServiceRequest, type ServiceType, type StatusGroup } from "@/lib/service-requests/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import type { Locale } from "@/lib/i18n/config";

type Dict = Dictionary["portal"]["requestsPage"];
type Props = {
  lang: Locale;
  title: string;
  dict: Dict;
  rows: ServiceRequest[];
  allowed: ServiceType[];
  mode: "live" | "demo";
  base: string;
  /** false when migration 0007 is not applied: the list is empty and submitting is disabled. */
  available: boolean;
  /** Agent assisted view: requests are made for this person, and there are no detail pages. */
  clientId?: string;
};

/** Compact page list: first, last, current and its neighbours, with gaps as null. */
export function pageWindow(current: number, total: number): (number | null)[] {
  if (total <= 6) return Array.from({ length: total }, (_, i) => i + 1); // few pages: show them all, as the mockups do
  const keep = new Set([1, total, current - 1, current, current + 1].filter((n) => n >= 1 && n <= total));
  const out: (number | null)[] = [];
  [...keep].sort((a, b) => a - b).forEach((n, i, a) => {
    if (i && n - a[i - 1] > 1) out.push(null);
    out.push(n);
  });
  return out;
}

export function RequestsView({ lang, title, dict, rows, allowed, mode, base, available, clientId }: Props) {
  const router = useRouter();
  const [group, setGroup] = useState<StatusGroup | "all">("all");
  const [type, setType] = useState<ServiceType | "all">("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(5);
  const [formOpen, setFormOpen] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const set = () => setSize(mq.matches ? 3 : 5);
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);

  const stats = useMemo(() => countStats(rows), [rows]);
  const typeLabel = (t: ServiceType) => dict.types[t];
  const filtered = useMemo(() => filterRequests(rows, { group, type, status: "all", query, typeLabel }), [rows, group, type, query]); // eslint-disable-line react-hooks/exhaustive-deps
  const pages = pageCount(filtered.length, size);
  const current = Math.min(page, pages);
  const shown = filtered.slice((current - 1) * size, current * size);
  const from = filtered.length ? (current - 1) * size + 1 : 0;
  const to = Math.min(current * size, filtered.length);
  const restricted = available && allowed.length === 0;
  const canRequest = available && allowed.length > 0;
  const filtering = group !== "all" || type !== "all" || query.trim() !== "";
  const clear = () => { setGroup("all"); setType("all"); setQuery(""); setPage(1); };
  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };
  const count = (g: StatusGroup | "all") => (g === "all" ? stats.total : g === "ongoing" ? stats.ongoing : g === "completed" ? stats.completed : stats.rejected);
  const when = (r: ServiceRequest) => shortDate(lang, r.createdAt);
  const stageOf = (r: ServiceRequest) => r.stage ?? (groupOf(r.status) === "ongoing" ? dict.statuses[r.status] : dict.noStage);
  const href = (r: ServiceRequest) => `${base}/${r.id}`;

  const statCards = [
    { key: "total", Icon: FileText, n: stats.total, label: dict.stats.total },
    { key: "completed", Icon: CheckCircle2, n: stats.completed, label: dict.stats.completed },
    { key: "ongoing", Icon: Clock, n: stats.ongoing, label: dict.stats.ongoing },
    { key: "rejected", Icon: XCircle, n: stats.rejected, label: dict.stats.rejected },
  ] as const;

  return (
    <div className={styles.page}>
      <div className={styles.head}>
        <div className={styles.titleBlock}>
          <h1>{title}</h1>
          <p>{dict.subtitle}</p>
        </div>
      </div>

      <section className={styles.stats} aria-label={dict.stats.label}>
        {statCards.map(({ key, Icon, n, label }) => (
          <div key={key} className={`${styles.stat} ${styles[`stat_${key}`]}`} data-testid={`stat-${key}`}>
            <span className={styles.statIcon}><Icon size={28} aria-hidden="true" /></span>
            <div><span>{label}</span><strong>{n}</strong></div>
          </div>
        ))}
      </section>

      <div className={styles.newWrap}>
        <button type="button" className={styles.btnGold} disabled={!canRequest} onClick={() => setFormOpen(true)}>
          <Plus size={20} aria-hidden="true" />{dict.newRequest}
        </button>
      </div>

      {!available && <p role="status" className={styles.note}>{dict.unavailable}</p>}
      {restricted && <p role="status" className={styles.note} data-testid="restricted">{dict.restricted}</p>}

      <ul className={styles.tabs} aria-label={dict.tabsLabel}>
        {(["all", ...STATUS_GROUPS] as const).map((g) => (
          <li key={g}>
            <button type="button" aria-pressed={group === g} onClick={() => reset(setGroup)(g)}>{dict.tabs[g]} ({count(g)})</button>
          </li>
        ))}
      </ul>

      <div className={styles.filters}>
        <label className={styles.search}>
          <span className={styles.srOnly}>{dict.searchLabel}</span>
          <Search size={20} aria-hidden="true" />
          <input type="search" value={query} placeholder={dict.search} onChange={(e) => reset(setQuery)(e.target.value)} />
        </label>
        <div className={styles.select}>
          <label htmlFor="rq-type">{dict.typeLabel}</label>
          <span className={styles.selectBox}><select id="rq-type" value={type} onChange={(e) => reset(setType)(e.target.value as ServiceType | "all")}>
            <option value="all">{dict.all}</option>
            {SERVICE_TYPES.filter((t) => allowed.includes(t) || rows.some((r) => r.type === t)).map((t) => <option key={t} value={t}>{dict.types[t]}</option>)}
          </select><ChevronDown size={20} aria-hidden="true" /></span>
        </div>
        <div className={styles.select}>
          <label htmlFor="rq-status">{dict.statusLabel}</label>
          <span className={styles.selectBox}><select id="rq-status" value={group} onChange={(e) => reset(setGroup)(e.target.value as StatusGroup | "all")}>
              <option value="all">{dict.all}</option>
              {STATUS_GROUPS.map((g) => <option key={g} value={g}>{dict.tabs[g]}</option>)}
            </select><ChevronDown size={20} aria-hidden="true" /></span>
        </div>
      </div>

      {rows.length === 0 ? (
        available && !restricted && (
          <div className={styles.empty} role="status"><FileText size={36} aria-hidden="true" /><strong>{dict.empty.title}</strong><p>{dict.empty.text}</p></div>
        )
      ) : filtered.length === 0 ? (
        <div className={styles.empty} role="status">
          <Search size={36} aria-hidden="true" /><strong>{dict.noMatch.title}</strong><p>{dict.noMatch.text}</p>
          {filtering && <button type="button" className={styles.btnOutline} onClick={clear}>{dict.noMatch.clear}</button>}
        </div>
      ) : (
        <>
          <div className={styles.tableWrap} data-testid="request-table">
            <table aria-label={dict.listLabel}>
              <thead>
                <tr>
                  <th scope="col">{dict.cols.ref}</th><th scope="col">{dict.cols.service}</th><th scope="col">{dict.cols.date}</th>
                  <th scope="col">{dict.cols.status}</th><th scope="col">{dict.cols.stage}</th>{!clientId && <th scope="col">{dict.cols.actions}</th>}
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.id}>
                    <td><span className={`${styles.refCell} ${r.status === "rejected" ? styles.refRejected : ""}`}><FileText size={20} aria-hidden="true" />{r.reference}</span></td>
                    <td>{r.subject}</td>
                    <td>{when(r)}</td>
                    <td><StatusBadge status={r.status} label={dict.badge[groupOf(r.status)]} /></td>
                    <td>{stageOf(r)}</td>
                    {!clientId && <td><Link className={styles.btnView} href={href(r)}><Eye size={18} aria-hidden="true" />{dict.view}<span className={styles.srOnly}> {r.reference}</span></Link></td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className={styles.cards} aria-label={dict.listLabel} data-testid="request-cards">
            {shown.map((r) => (
              <li key={r.id} className={styles.card}>
                <FileText size={26} aria-hidden="true" className={styles.cardIcon} />
                <strong className={styles.cardRef}>{r.reference}</strong>
                <span className={styles.cardName}>{r.subject}</span>
                <StatusBadge status={r.status} label={dict.badge[groupOf(r.status)]} />
                <span className={styles.cardDate}><CalendarDays size={20} aria-hidden="true" />{when(r)}</span>
                {!clientId && <Link className={styles.btnView} href={href(r)}><Eye size={18} aria-hidden="true" />{dict.view}<span className={styles.srOnly}> {r.reference}</span></Link>}
              </li>
            ))}
          </ul>
          <div className={styles.pager}>
            <p data-testid="summary">{dict.summary.replace("{from}", String(from)).replace("{to}", String(to)).replace("{total}", String(filtered.length))}</p>
            {pages > 1 && (
              <nav aria-label={dict.pager.label}>
                <button type="button" aria-label={dict.pager.prev} disabled={current === 1} onClick={() => setPage(current - 1)}><ChevronLeft size={18} aria-hidden="true" /></button>
                {pageWindow(current, pages).map((n, i) => n === null ? <span key={`g${i}`} aria-hidden="true">…</span> : (
                  <button key={n} type="button" aria-label={dict.pager.page.replace("{n}", String(n))} aria-current={n === current ? "page" : undefined} onClick={() => setPage(n)}>{n}</button>
                ))}
                <button type="button" aria-label={dict.pager.next} disabled={current === pages} onClick={() => setPage(current + 1)}><ChevronRight size={18} aria-hidden="true" /></button>
              </nav>
            )}
          </div>
        </>
      )}
      <RequestForm open={formOpen} onClose={() => { setFormOpen(false); router.refresh(); }} allowed={allowed} demo={mode === "demo"} dict={dict} clientId={clientId} />
    </div>
  );
}
