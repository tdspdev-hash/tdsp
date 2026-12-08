"use client";

import { useSavedJobs } from "@/lib/jobs/useSavedJobs";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Filter, Search, ShieldCheck, Users, GraduationCap, Handshake, UserPlus } from "lucide-react";
import { pageWindow } from "@/components/member/requests/RequestsView";
import { JOB_CATEGORIES, countByCategory, daysBetween, filterVacancies, SORTS, type DateRange, type JobCategory, type JobLevel, type JobSort, type JobType, type Vacancy } from "@/lib/jobs/config";
import { pageCount } from "@/lib/service-requests/config";
import { AjiraCard } from "./AjiraCard";
import { AjiraFilters } from "./AjiraFilters";
import { AjiraHero } from "./AjiraHero";
import type { JobsDict } from "./JobCard";
import { CATEGORY_ICONS } from "./jobIcons";
import styles from "./Ajira.module.css";

type Props = { lang: string; dict: JobsDict; vacancies: Vacancy[]; base: string; today: string; joinHref: string };
const BENEFITS = [{ key: "verified", Icon: ShieldCheck }, { key: "all", Icon: Users }, { key: "career", Icon: GraduationCap }, { key: "employers", Icon: Handshake }] as const;

/** Public Ajira page (desktop and phone). Search, category, filters, sort, paging and bookmarks are local demo state: nothing is stored or sent. */
export function AjiraBoard({ lang, dict, vacancies, base, today, joinHref }: Props) {
  const [query, setQuery] = useState("");
  const [region, setRegion] = useState("all");
  const [types, setTypes] = useState<JobType[]>([]);
  const [levels, setLevels] = useState<JobLevel[]>([]);
  const [range, setRange] = useState<DateRange>("any");
  const [category, setCategory] = useState<JobCategory | "all">("all");
  const [sort, setSort] = useState<JobSort>("recent");
  const { saved, toggle: toggleSaved } = useSavedJobs();
  const [page, setPage] = useState(1);
  const [panel, setPanel] = useState(false);
  const [dot, setDot] = useState(0);
  const listRef = useRef<HTMLElement>(null);
  const strip = useRef<HTMLUListElement>(null);
  const size = 5;

  const regions = useMemo(() => [...new Set(vacancies.map((v) => v.region))].sort(), [vacancies]);
  const filtered = useMemo(
    () => filterVacancies(vacancies, { category, types, levels, region, query, range, sort, today }, (v) => dict.categories[v.category], (v) => dict.types[v.type]),
    [vacancies, category, types, levels, region, query, range, sort, today, dict],
  );
  const pages = pageCount(filtered.length, size);
  const current = Math.min(page, pages);
  const shown = filtered.slice((current - 1) * size, current * size);
  const set = <T,>(fn: (v: T) => void) => (v: T) => { fn(v); setPage(1); };
  const clear = () => { setQuery(""); setRegion("all"); setTypes([]); setLevels([]); setRange("any"); setCategory("all"); setSort("recent"); setPage(1); };
  const search = () => { setPage(1); listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); };

  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    const on = () => setDot(Math.min(2, Math.round((el.scrollLeft / Math.max(1, el.scrollWidth - el.clientWidth)) * 2)));
    el.addEventListener("scroll", on, { passive: true });
    return () => el.removeEventListener("scroll", on);
  }, []);

  const filters = (
    <AjiraFilters dict={dict} all={vacancies} regions={regions} types={types} levels={levels} region={region} range={range}
      onTypes={set(setTypes)} onLevels={set(setLevels)} onRegion={set(setRegion)} onRange={set(setRange)} onClear={clear} ageOf={(v) => daysBetween(v.postedAt, today)} />
  );

  return (
    <>
      <AjiraHero dict={dict} regions={regions} query={query} region={region} type={types.length === 1 ? types[0] : "all"}
        onQuery={set(setQuery)} onRegion={set(setRegion)} onType={(v) => set(setTypes)(v === "all" ? [] : [v])} onSearch={search} />

      <div className={`containerWide ${styles.body}`}>
        <ul className={styles.benefits} aria-label={dict.benefits.verified.title}>
          {BENEFITS.map(({ key, Icon }) => (
            <li key={key}><Icon size={36} strokeWidth={1.6} aria-hidden="true" /><div><strong>{dict.benefits[key].title}</strong><span>{dict.benefits[key].text}</span></div></li>
          ))}
        </ul>

        <div className={styles.sectionHead}><h2>{dict.categoriesTitle}</h2>{category !== "all" && <button type="button" onClick={() => set(setCategory)("all")}>{dict.viewAll} <ArrowRight size={16} aria-hidden="true" /></button>}</div>
        <ul ref={strip} className={styles.cats} aria-label={dict.categoriesLabel}>
          {JOB_CATEGORIES.map((c) => {
            const Icon = CATEGORY_ICONS[c];
            return (
              <li key={c}>
                <button type="button" aria-pressed={category === c} onClick={() => set(setCategory)(category === c ? "all" : c)}>
                  <Icon size={30} strokeWidth={1.6} aria-hidden="true" /><strong>{dict.categories[c]}</strong><span>({countByCategory(vacancies, c)})</span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className={styles.dots} aria-hidden="true">{[0, 1, 2].map((i) => <span key={i} className={i === dot ? styles.dotOn : undefined} />)}</div>

        <div className={styles.layout}>
          <aside className={styles.sidebar} aria-label={dict.filter.title}>{filters}</aside>
          <button type="button" className={styles.filterToggle} aria-expanded={panel} aria-controls="aj-panel" onClick={() => setPanel((p) => !p)}><Filter size={18} aria-hidden="true" />{dict.filter.open}</button>
          {panel && <div id="aj-panel" className={styles.panel}>{filters}</div>}

          <section ref={listRef} className={styles.results} aria-labelledby="aj-latest">
            <div className={styles.resultsHead}>
              <div>
                <h2 id="aj-latest">{dict.list.latest} <span className={styles.count}>({filtered.length})</span></h2>
                <p>{dict.list.showing.replace("{n}", String(filtered.length))}</p>
              </div>
              <label className={styles.sort}>{dict.list.sortBy}:
                <select value={sort} onChange={(e) => set(setSort)(e.target.value as JobSort)}>{SORTS.map((s) => <option key={s} value={s}>{dict.list.sorts[s]}</option>)}</select>
              </label>
            </div>
            {filtered.length === 0 ? (
              <div className={styles.empty} role="status"><Search size={32} aria-hidden="true" /><strong>{dict.noMatch.title}</strong><p>{dict.noMatch.text}</p><button type="button" onClick={clear}>{dict.noMatch.clear}</button></div>
            ) : (
              <ul className={styles.list} aria-label={dict.listLabel} data-testid="jobs">
                {shown.map((v) => <AjiraCard key={v.id} lang={lang} dict={dict} job={v} href={`${base}/${v.id}`} today={today} saved={saved.includes(v.id)} onSave={() => toggleSaved(v.id)} />)}
              </ul>
            )}
            {pages > 1 && (
              <nav className={styles.pager} aria-label={dict.pager.label}>
                <button type="button" aria-label={dict.pager.prev} disabled={current === 1} onClick={() => setPage(current - 1)}><ChevronLeft size={18} aria-hidden="true" /></button>
                {pageWindow(current, pages).map((n, i) => n === null ? <span key={`g${i}`} aria-hidden="true">…</span> : <button key={n} type="button" aria-label={dict.pager.page.replace("{n}", String(n))} aria-current={n === current ? "page" : undefined} onClick={() => setPage(n)}>{n}</button>)}
                <button type="button" aria-label={dict.pager.next} disabled={current === pages} onClick={() => setPage(current + 1)}><ChevronRight size={18} aria-hidden="true" /></button>
              </nav>
            )}
          </section>
        </div>

        <section className={styles.banner} aria-labelledby="aj-banner">
          <Image src="/aj-banner.jpg" alt="" fill sizes="(min-width: 900px) 40vw, 100vw" className={styles.bannerImg} />
          <div className={styles.bannerText}><h2 id="aj-banner">{dict.banner.title}</h2><p>{dict.banner.text}</p></div>
          <Link href={joinHref} className={styles.bannerBtn}><UserPlus size={18} aria-hidden="true" />{dict.banner.button}<ArrowRight size={18} aria-hidden="true" /></Link>
        </section>
      </div>
    </>
  );
}
