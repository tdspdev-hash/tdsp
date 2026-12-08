"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { BookOpen, Briefcase, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Clock, Eye, Laptop, Leaf, MapPin, Phone, Plus, Scissors, Search, Store, XCircle, type LucideIcon } from "lucide-react";
import { pageWindow } from "@/components/member/requests/RequestsView";
import rq from "@/components/member/requests/Requests.module.css";
import styles from "./Markets.module.css";
import { countStats, filterListings, formatPrice, MARKET_CATEGORIES, SORTS, type Listing, type MarketCategory, type MarketSort } from "@/lib/markets/config";
import { pageCount } from "@/lib/service-requests/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";

type Dict = Dictionary["portal"]["marketsPage"];
export const CATEGORY_ICONS: Record<MarketCategory, LucideIcon> = { kilimo: Leaf, ufundi: Scissors, teknolojia: Laptop, biashara: Briefcase, huduma: BookOpen };
type Props = { title: string; dict: Dict; listings: Listing[]; base: string; contactHref: string; demo: boolean };

export function MarketsView({ title, dict, listings, base, contactHref }: Props) {
  const [category, setCategory] = useState<MarketCategory | "all">("all");
  const [region, setRegion] = useState("all");
  const [sort, setSort] = useState<MarketSort>("newest");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(4);
  const [note, setNote] = useState(false);

  useEffect(() => {
    const mqs = [window.matchMedia("(max-width: 639px)"), window.matchMedia("(min-width: 900px) and (max-width: 1399px)")];
    const set = () => setSize(mqs[0].matches ? 3 : mqs[1].matches ? 6 : 4);
    set();
    mqs.forEach((m) => m.addEventListener("change", set));
    return () => mqs.forEach((m) => m.removeEventListener("change", set));
  }, []);

  const stats = useMemo(() => countStats(listings), [listings]);
  const regions = useMemo(() => [...new Set(listings.map((l) => l.region))].sort(), [listings]);
  const categoryLabel = (c: MarketCategory) => dict.categories[c];
  const filtered = useMemo(() => filterListings(listings, { category, region, query, sort, categoryLabel }), [listings, category, region, query, sort]); // eslint-disable-line react-hooks/exhaustive-deps
  const pages = pageCount(filtered.length, size);
  const current = Math.min(page, pages);
  const shown = filtered.slice((current - 1) * size, current * size);
  const from = filtered.length ? (current - 1) * size + 1 : 0;
  const to = Math.min(current * size, filtered.length);
  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };
  const clear = () => { setCategory("all"); setRegion("all"); setQuery(""); setSort("newest"); setPage(1); };
  const count = (c: MarketCategory | "all") => (c === "all" ? listings.length : listings.filter((l) => l.category === c).length);

  const statCards = [
    { key: "total", Icon: Store, n: stats.total, label: dict.stats.total },
    { key: "completed", Icon: CheckCircle2, n: stats.active, label: dict.stats.active },
    { key: "ongoing", Icon: Clock, n: stats.review, label: dict.stats.review },
    { key: "rejected", Icon: XCircle, n: stats.expired, label: dict.stats.expired },
  ] as const;

  return (
    <div className={rq.page}>
      <div className={rq.head}>
        <div className={rq.titleBlock}><h1>{title}</h1><p>{dict.subtitle}</p></div>
      </div>

      <section className={rq.stats} aria-label={dict.stats.label}>
        {statCards.map(({ key, Icon, n, label }) => (
          <div key={key} className={`${rq.stat} ${rq[`stat_${key}`]}`} data-testid={`stat-${key}`}>
            <span className={rq.statIcon}><Icon size={28} aria-hidden="true" /></span>
            <div><span>{label}</span><strong>{n}</strong></div>
          </div>
        ))}
      </section>

      <div className={rq.newWrap}>
        <button type="button" className={rq.btnGold} aria-describedby={note ? "mk-soon" : undefined} onClick={() => setNote(true)}>
          <Plus size={20} aria-hidden="true" />{dict.advertise}
        </button>
        {note && <p id="mk-soon" role="status" className={styles.soon}>{dict.advertiseSoon}</p>}
      </div>

      <ul className={`${rq.tabs} ${styles.chips}`} aria-label={dict.categoriesLabel}>
        {(["all", ...MARKET_CATEGORIES] as const).map((c) => {
          const Icon = c === "all" ? null : CATEGORY_ICONS[c];
          return (
            <li key={c}>
              <button type="button" aria-pressed={category === c} onClick={() => reset(setCategory)(c)}>
                {Icon && <Icon size={18} aria-hidden="true" />}{c === "all" ? dict.all : dict.categories[c]} ({count(c)})
              </button>
            </li>
          );
        })}
      </ul>

      <div className={`${rq.filters} ${styles.filters}`}>
        <label className={rq.search}>
          <span className={rq.srOnly}>{dict.searchLabel}</span>
          <Search size={20} aria-hidden="true" />
          <input type="search" value={query} placeholder={dict.search} onChange={(e) => reset(setQuery)(e.target.value)} />
        </label>
        <div className={`${rq.select} ${styles.categorySelect}`}>
          <label htmlFor="mk-category">{dict.categoryLabel}</label>
          <span className={rq.selectBox}>
            <select id="mk-category" value={category} onChange={(e) => reset(setCategory)(e.target.value as MarketCategory | "all")}>
              <option value="all">{dict.allOption}</option>
              {MARKET_CATEGORIES.map((c) => <option key={c} value={c}>{dict.categories[c]}</option>)}
            </select><ChevronDown size={20} aria-hidden="true" />
          </span>
        </div>
        <div className={rq.select}>
          <label htmlFor="mk-region">{dict.regionLabel}</label>
          <span className={rq.selectBox}>
            <select id="mk-region" value={region} onChange={(e) => reset(setRegion)(e.target.value)}>
              <option value="all">{dict.allOption}</option>
              {regions.map((r) => <option key={r} value={r}>{r}</option>)}
            </select><ChevronDown size={20} aria-hidden="true" />
          </span>
        </div>
        <div className={rq.select}>
          <label htmlFor="mk-sort">{dict.sortLabel}</label>
          <span className={rq.selectBox}>
            <select id="mk-sort" value={sort} onChange={(e) => reset(setSort)(e.target.value as MarketSort)}>
              {SORTS.map((s) => <option key={s} value={s}>{dict.sorts[s]}</option>)}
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
          <ul className={styles.grid} aria-label={dict.listLabel} data-testid="listings">
            {shown.map((l) => {
              const Icon = CATEGORY_ICONS[l.category];
              return (
                <li key={l.id} className={styles.card}>
                  <div className={styles.media}>
                    {l.image ? <Image src={l.image} alt="" fill sizes="(max-width: 899px) 120px, 280px" className={styles.photo} /> : <span className={styles.placeholder}><Icon size={40} aria-hidden="true" /></span>}
                    <span className={styles.badge}><Icon size={16} aria-hidden="true" />{dict.categories[l.category]}</span>
                  </div>
                  <div className={styles.body}>
                    <h2>{l.title}</h2>
                    <p className={styles.desc}>{l.description}</p>
                    <p className={styles.where}><MapPin size={16} aria-hidden="true" />{l.area}, {l.region}</p>
                    <p className={styles.price}>{formatPrice(l, dict.priceOnRequest)}</p>
                    <div className={styles.actions}>
                      <Link href={contactHref} className={rq.btnOutline}><Phone size={16} aria-hidden="true" />{dict.contact}<span className={rq.srOnly}> {l.title}</span></Link>
                      <Link href={`${base}/${l.id}`} className={styles.btnSolid}><Eye size={16} aria-hidden="true" />{dict.view}<span className={rq.srOnly}> {l.title}</span></Link>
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
      <p className={styles.guarantee}>{dict.guarantee}</p>
    </div>
  );
}
