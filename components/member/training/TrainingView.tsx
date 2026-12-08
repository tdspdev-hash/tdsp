"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { BarChart3, CalendarDays, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, GraduationCap, Info, MapPin, Search, Users } from "lucide-react";
import { pageWindow } from "@/components/member/requests/RequestsView";
import rq from "@/components/member/requests/Requests.module.css";
import styles from "./Training.module.css";
import { countStats, filterTraining, formatRange, TARGET_GROUPS, TRAINING_STATUSES, type Training, type TargetGroup, type TrainingStatus } from "@/lib/training/config";
import { pageCount } from "@/lib/service-requests/config";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";

type Dict = Dictionary["portal"]["trainingPage"];
type Props = { lang: Locale; dict: Dict; rows: Training[]; base: string };

export function StatusPill({ status, label }: { status: TrainingStatus; label: string }) {
  const Icon = status === "upcoming" ? CalendarDays : CheckCircle2;
  return <span className={`${styles.status} ${styles[`status_${status}`]}`} data-status={status}><Icon size={16} aria-hidden="true" />{label}</span>;
}

export function TrainingView({ lang, dict, rows, base }: Props) {
  const [status, setStatus] = useState<TrainingStatus | "all">("all");
  const [region, setRegion] = useState("all");
  const [group, setGroup] = useState<TargetGroup | "all">("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(4);

  useEffect(() => {
    const mqs = [window.matchMedia("(max-width: 639px)"), window.matchMedia("(min-width: 900px) and (max-width: 1399px)")];
    const set = () => setSize(mqs[0].matches ? 3 : mqs[1].matches ? 6 : 4);
    set();
    mqs.forEach((m) => m.addEventListener("change", set));
    return () => mqs.forEach((m) => m.removeEventListener("change", set));
  }, []);

  const stats = useMemo(() => countStats(rows), [rows]);
  const regions = useMemo(() => [...new Set(rows.map((t) => t.region))].sort(), [rows]);
  const filtered = useMemo(() => filterTraining(rows, { status, region, group, query }), [rows, status, region, group, query]);
  const pages = pageCount(filtered.length, size);
  const current = Math.min(page, pages);
  const shown = filtered.slice((current - 1) * size, current * size);
  const from = filtered.length ? (current - 1) * size + 1 : 0;
  const to = Math.min(current * size, filtered.length);
  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };
  const clear = () => { setStatus("all"); setRegion("all"); setGroup("all"); setQuery(""); setPage(1); };
  const count = (s: TrainingStatus | "all") => (s === "all" ? stats.total : stats[s]);
  const primary = (t: Training) => (t.status === "ongoing" ? { label: dict.join, Icon: null } : t.status === "upcoming" ? { label: dict.register, Icon: null } : { label: dict.report, Icon: BarChart3 });

  const cards = [
    { key: "total", Icon: GraduationCap, v: String(stats.total), label: dict.stats.total },
    { key: "ongoing", Icon: CalendarDays, v: String(stats.ongoing), label: dict.stats.ongoing },
    { key: "completed", Icon: CheckCircle2, v: String(stats.completed), label: dict.stats.completed },
    { key: "attended", Icon: Users, v: "—", label: dict.stats.attended },
  ] as const;

  return (
    <>
      <section className={`${rq.stats} ${styles.stats}`} aria-label={dict.stats.label}>
        {cards.map(({ key, Icon, v, label }) => (
          <div key={key} className={`${rq.stat} ${rq.stat_total}`} data-testid={`stat-${key}`} title={key === "attended" ? dict.stats.attendedNote : undefined}>
            <span className={rq.statIcon}><Icon size={28} aria-hidden="true" /></span>
            <div><span>{label}</span><strong>{v}</strong></div>
          </div>
        ))}
      </section>

      <ul className={`${rq.tabs} ${styles.tabs}`} aria-label={dict.tabsLabel}>
        {(["all", ...TRAINING_STATUSES] as const).map((s) => (
          <li key={s}><button type="button" aria-pressed={status === s} onClick={() => reset(setStatus)(s)}>{dict.tabs[s]} ({count(s)})</button></li>
        ))}
      </ul>

      <div className={`${styles.filters}`}>
        <label className={`${rq.search} ${styles.search}`}>
          <span className={rq.srOnly}>{dict.searchLabel}</span>
          <Search size={20} aria-hidden="true" />
          <input type="search" value={query} placeholder={dict.search} onChange={(e) => reset(setQuery)(e.target.value)} />
        </label>
        <div className={rq.select}>
          <label htmlFor="tr-region">{dict.regionLabel}</label>
          <span className={rq.selectBox}>
            <select id="tr-region" value={region} onChange={(e) => reset(setRegion)(e.target.value)}>
              <option value="all">{dict.allOption}</option>
              {regions.map((r) => <option key={r} value={r}>{r}</option>)}
            </select><ChevronDown size={20} aria-hidden="true" />
          </span>
        </div>
        <div className={rq.select}>
          <label htmlFor="tr-group">{dict.groupLabel}</label>
          <span className={rq.selectBox}>
            <select id="tr-group" value={group} onChange={(e) => reset(setGroup)(e.target.value as TargetGroup | "all")}>
              <option value="all">{dict.allOption}</option>
              {TARGET_GROUPS.map((g) => <option key={g} value={g}>{dict.groups[g]}</option>)}
            </select><ChevronDown size={20} aria-hidden="true" />
          </span>
        </div>
        <div className={rq.select}>
          <label htmlFor="tr-status">{dict.statusLabel}</label>
          <span className={rq.selectBox}>
            <select id="tr-status" value={status} onChange={(e) => reset(setStatus)(e.target.value as TrainingStatus | "all")}>
              <option value="all">{dict.allOption}</option>
              {TRAINING_STATUSES.map((s) => <option key={s} value={s}>{dict.tabs[s]}</option>)}
            </select><ChevronDown size={20} aria-hidden="true" />
          </span>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className={rq.empty} role="status">
          <Search size={36} aria-hidden="true" /><strong>{dict.noMatch.title}</strong><p>{dict.noMatch.text}</p>
          <button type="button" className={rq.btnOutline} onClick={clear}>{dict.noMatch.clear}</button>
        </div>
      ) : (
        <>
          <ul id="tr-list" className={styles.grid} aria-label={dict.listLabel} data-testid="trainings">
            {shown.map((t) => {
              const p = primary(t);
              return (
                <li key={t.id} className={styles.card}>
                  <div className={styles.media}>
                    {t.image ? <Image src={t.image} alt="" fill sizes="(max-width: 899px) 120px, 280px" className={styles.photo} /> : <span className={styles.placeholder}><GraduationCap size={40} aria-hidden="true" /></span>}
                  </div>
                  <StatusPill status={t.status} label={dict.badge[t.status]} />
                  <div className={styles.body}>
                    <h3>{t.title}</h3>
                    <p className={styles.desc}>{t.description}</p>
                    <p className={styles.meta}><CalendarDays size={16} aria-hidden="true" />{formatRange(lang, t.startsOn, t.endsOn)}</p>
                    <p className={styles.meta}><MapPin size={16} aria-hidden="true" />{t.area}, {t.region}</p>
                    <div className={styles.actions}>
                      <Link href={`${base}/${t.id}`} className={rq.btnOutline}><Info size={16} aria-hidden="true" />{dict.details}<span className={rq.srOnly}> {t.title}</span></Link>
                      <Link href={`${base}/${t.id}#tr-registration`} className={styles.btnSolid}>{p.Icon && <p.Icon size={16} aria-hidden="true" />}{p.label}<span className={rq.srOnly}> {t.title}</span></Link>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className={rq.pager}>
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
    </>
  );
}
