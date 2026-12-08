"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Bookmark, BookmarkCheck, Briefcase, CalendarClock, ChevronDown, ChevronLeft, ChevronRight, ClipboardList, Search } from "lucide-react";
import { useSavedJobs } from "@/lib/jobs/useSavedJobs";
import { JobCard, type JobsDict } from "@/components/jobs/JobCard";
import jobs from "@/components/jobs/Jobs.module.css";
import { pageWindow } from "@/components/member/requests/RequestsView";
import rq from "@/components/member/requests/Requests.module.css";
import hub from "./JobsHub.module.css";
import { JOB_CATEGORIES, JOB_TYPES, countByCategory, filterVacancies, type JobCategory, type JobType, type Vacancy } from "@/lib/jobs/config";
import { pageCount } from "@/lib/service-requests/config";

type Menu = { search: string; saved: string; applications: string };
type Props = { lang: string; title: string; dict: JobsDict; vacancies: Vacancy[]; base: string; today: string; menu: Menu; appsTotal: number; appsPending: number; pendingLabel: string };
const DAY = 86_400_000;

/** Member Ajira list: the same published vacancies for every category. Search, filters, paging and Save are local state only (nothing is stored). */
export function JobsView({ lang, title, dict, vacancies, base, today, menu, appsTotal, appsPending, pendingLabel }: Props) {
  const [category, setCategory] = useState<JobCategory | "all">("all");
  const [type, setType] = useState<JobType | "all">("all");
  const [region, setRegion] = useState("all");
  const [query, setQuery] = useState("");
  const [onlySaved, setOnlySaved] = useState(false);
  const { saved, toggle } = useSavedJobs();
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(6);

  useEffect(() => {
    const m = window.matchMedia("(max-width: 639px)");
    const set = () => setSize(m.matches ? 3 : 6);
    set();
    m.addEventListener("change", set);
    return () => m.removeEventListener("change", set);
  }, []);

  const regions = useMemo(() => [...new Set(vacancies.map((v) => v.region))].sort(), [vacancies]);
  const open = vacancies.filter((v) => v.deadline >= today);
  const closing = open.filter((v) => (Date.parse(v.deadline) - Date.parse(today)) / DAY <= 14);
  const filtered = useMemo(
    () => filterVacancies(vacancies, { category, types: type === "all" ? [] : [type], levels: [], region, query, range: "any", sort: "recent", today }, (v) => dict.categories[v.category]).filter((v) => !onlySaved || saved.includes(v.id)),
    [vacancies, category, type, region, query, onlySaved, saved, dict, today],
  );
  const pages = pageCount(filtered.length, size);
  const current = Math.min(page, pages);
  const shown = filtered.slice((current - 1) * size, current * size);
  const from = filtered.length ? (current - 1) * size + 1 : 0;
  const to = Math.min(current * size, filtered.length);
  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };
  const clear = () => { setCategory("all"); setType("all"); setRegion("all"); setQuery(""); setOnlySaved(false); setPage(1); };

  const cards = [
    { key: "total", Icon: Briefcase, n: vacancies.length, label: dict.stats.total },
    { key: "completed", Icon: CalendarClock, n: open.length, label: dict.stats.open },
    { key: "ongoing", Icon: CalendarClock, n: closing.length, label: dict.stats.closing },
    { key: "rejected", Icon: BookmarkCheck, n: saved.length, label: dict.stats.saved },
  ] as const;

  const select = <T extends string>(id: string, label: string, value: T, set: (v: T) => void, options: [string, string][]) => (
    <div className={rq.select}>
      <label htmlFor={id}>{label}</label>
      <span className={rq.selectBox}>
        <select id={id} value={value} onChange={(e) => reset(set)(e.target.value as T)}>
          <option value="all">{dict.allOption}</option>
          {options.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select><ChevronDown size={20} aria-hidden="true" />
      </span>
    </div>
  );

  return (
    <div className={rq.page}>
      <div className={hub.banner}><h1>{title}</h1><p>{dict.subtitle}</p></div>
      <ul className={hub.sections} aria-label={title}>
        <li><Link href={base} aria-current="page"><Search size={24} aria-hidden="true" /><span>{menu.search}</span></Link></li>
        <li><Link href={`${base}/saved`}><Bookmark size={24} aria-hidden="true" /><span>{menu.saved}<small>{saved.length}</small></span></Link></li>
        <li><Link href={`${base}/applications`}><ClipboardList size={24} aria-hidden="true" /><span>{menu.applications}<small>{appsTotal} · {appsPending} {pendingLabel}</small></span></Link></li>
      </ul>
      <div className={hub.main}>

      <section className={rq.stats} aria-label={dict.stats.label}>
        {cards.map(({ key, Icon, n, label }) => (
          <div key={key} className={`${rq.stat} ${rq[`stat_${key}`]}`} data-testid={`stat-${key}`}>
            <span className={rq.statIcon}><Icon size={28} aria-hidden="true" /></span>
            <div><span>{label}</span><strong>{n}</strong></div>
          </div>
        ))}
      </section>

      <ul className={rq.tabs} aria-label={dict.categoriesLabel}>
        {(["all", ...JOB_CATEGORIES] as const).map((c) => (
          <li key={c}><button type="button" aria-pressed={category === c} onClick={() => reset(setCategory)(c)}>{c === "all" ? dict.all : dict.categories[c]} ({countByCategory(vacancies, c)})</button></li>
        ))}
      </ul>

      <div className={rq.filters}>
        <label className={rq.search}>
          <span className={rq.srOnly}>{dict.searchLabel}</span>
          <Search size={20} aria-hidden="true" />
          <input type="search" value={query} placeholder={dict.search} onChange={(e) => reset(setQuery)(e.target.value)} />
        </label>
        {select("jb-type", dict.typeLabel, type, setType, JOB_TYPES.map((t) => [t, dict.types[t]]))}
        {select("jb-region", dict.regionLabel, region, setRegion, regions.map((r) => [r, r]))}
        <div className={rq.select}>
          <label htmlFor="jb-saved">{dict.savedOnly}</label>
          <button type="button" id="jb-saved" className={rq.btnOutline} aria-pressed={onlySaved} onClick={() => reset(setOnlySaved)(!onlySaved)}>
            <Bookmark size={18} aria-hidden="true" />{onlySaved ? dict.saved : dict.savedOnly}
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className={rq.empty} role="status">
          <Search size={36} aria-hidden="true" /><strong>{dict.noMatch.title}</strong><p>{dict.noMatch.text}</p>
          <button type="button" className={rq.btnOutline} onClick={clear}>{dict.noMatch.clear}</button>
        </div>
      ) : (
        <>
          <ul className={jobs.list} aria-label={dict.listLabel} data-testid="jobs">
            {shown.map((v) => (
              <JobCard key={v.id} lang={lang} dict={dict} job={v} href={`${base}/${v.id}`}
                action={<button type="button" className={rq.btnOutline} aria-pressed={saved.includes(v.id)} onClick={() => toggle(v.id)}>
                  {saved.includes(v.id) ? <BookmarkCheck size={18} aria-hidden="true" /> : <Bookmark size={18} aria-hidden="true" />}{saved.includes(v.id) ? dict.saved : dict.save}<span className={rq.srOnly}> {v.title}</span>
                </button>} />
            ))}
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
          {saved.length > 0 && <p className={rq.srOnly} role="status">{dict.savedNote}</p>}
        </>
      )}
      <p style={{ margin: 0, color: "var(--color-muted)", fontSize: "0.85rem" }}>{dict.safety}</p>
      </div>
    </div>
  );
}
