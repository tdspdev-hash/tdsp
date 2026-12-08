"use client";

import { useEffect, useMemo, useState } from "react";
import { BookOpen, ChevronDown, ChevronLeft, ChevronRight, Download, Eye, FileText, Folder, Globe, Layers, PenSquare, BarChart3, Search, Upload, Users, type LucideIcon } from "lucide-react";
import { shortDate } from "@/components/member/membership/format";
import { pageWindow } from "@/components/member/requests/RequestsView";
import rq from "@/components/member/requests/Requests.module.css";
import styles from "./Documents.module.css";
import { countByCategory, countStats, DOC_CATEGORIES, DOC_SORTS, DOC_TYPES, DOC_VISIBILITIES, filterDocuments, formatSize, type DocCategory, type DocSort, type DocType, type DocVisibility, type MemberDocument } from "@/lib/member-documents/config";
import { pageCount } from "@/lib/service-requests/config";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";

type Dict = Dictionary["portal"]["documentsPage"];
const CAT_ICONS: Record<DocCategory | "all", LucideIcon> = { all: Layers, policy: FileText, forms: PenSquare, reports: BarChart3, publications: BookOpen, resources: Folder };

export function DocumentsHead({ title, subtitle }: { title: string; subtitle: string }) {
  return <div className={`${rq.head} ${styles.head}`}><div className={rq.titleBlock}><h1>{title}</h1><p>{subtitle}</p></div></div>;
}

function FileIcon({ type }: { type: DocType }) {
  return <span className={`${styles.file} ${styles[`file_${type}`]}`} aria-hidden="true" data-type={type}>{type === "pdf" ? "PDF" : type === "docx" ? "W" : "X"}</span>;
}
function Visibility({ v, label }: { v: DocVisibility; label: string }) {
  const Icon = v === "public" ? Globe : Users;
  return <span className={`${styles.vis} ${styles[`vis_${v}`]}`} data-visibility={v}><Icon size={16} aria-hidden="true" />{label}</span>;
}

function Actions({ d, dict, act }: { d: MemberDocument; dict: Dict; act: (d: MemberDocument) => void }) {
  if (d.fileUrl) {
    return (
      <>
        <a className={styles.btnView} href={d.fileUrl} target="_blank" rel="noopener"><Eye size={18} aria-hidden="true" />{dict.view}<span className={rq.srOnly}> {d.title}</span></a>
        <a className={styles.btnGet} href={d.downloadUrl ?? `${d.fileUrl}?download=1`}><Download size={18} aria-hidden="true" />{dict.download}<span className={rq.srOnly}> {d.title}</span></a>
      </>
    );
  }
  return (
    <>
      <button type="button" className={styles.btnView} onClick={() => act(d)}><Eye size={18} aria-hidden="true" />{dict.view}<span className={rq.srOnly}> {d.title}</span></button>
      <button type="button" className={styles.btnGet} onClick={() => act(d)}><Download size={18} aria-hidden="true" />{dict.download}<span className={rq.srOnly}> {d.title}</span></button>
    </>
  );
}

function Select<T extends string>({ id, label, value, set, options }: { id: string; label: string; value: T; set: (v: T) => void; options: [T, string][] }) {
  return (
    <div className={rq.select}>
      <label htmlFor={id}>{label}</label>
      <span className={rq.selectBox}>
        <select id={id} value={value} onChange={(e) => set(e.target.value as T)}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <ChevronDown size={20} aria-hidden="true" />
      </span>
    </div>
  );
}

type Props = { lang: Locale; title: string; dict: Dict; rows: MemberDocument[]; /** Database records: members cannot upload and downloads are not counted, so neither is offered. */ live?: boolean };

export function DocumentsView({ lang, title, dict, rows, live = false }: Props) {
  const [category, setCategory] = useState<DocCategory | "all">("all");
  const [type, setType] = useState<DocType | "all">("all");
  const [visibility, setVisibility] = useState<DocVisibility | "all">("all");
  const [sort, setSort] = useState<DocSort>("newest");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(5);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const set = () => setSize(mq.matches ? 3 : 5);
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);

  const stats = useMemo(() => countStats(rows), [rows]);
  const filtered = useMemo(() => filterDocuments(rows, { category, type, visibility, sort, query }), [rows, category, type, visibility, sort, query]);
  const pages = pageCount(filtered.length, size);
  const current = Math.min(page, pages);
  const shown = filtered.slice((current - 1) * size, current * size);
  const from = filtered.length ? (current - 1) * size + 1 : 0;
  const to = Math.min(current * size, filtered.length);
  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };
  const clear = () => { setCategory("all"); setType("all"); setVisibility("all"); setSort("newest"); setQuery(""); setPage(1); };
  // Demo rows have no file behind them: neither action may pretend to open or download anything.
  const act = (d: MemberDocument) => setNote(dict.actionNote.replace("{title}", d.title));

  const cards = [
    { key: "total", Icon: FileText, v: String(stats.total), label: dict.stats.total },
    { key: "public", Icon: Globe, v: String(stats.public), label: dict.stats.public },
    { key: "members", Icon: Users, v: String(stats.members), label: dict.stats.members },
    { key: "downloaded", Icon: Download, v: "—", label: dict.stats.downloaded },
  ] as const;
  const idLine = (d: MemberDocument) => [d.code && `${dict.docId}: ${d.code}`, d.version && `${dict.version} ${d.version}`].filter(Boolean).join(" · ");
  const added = (d: MemberDocument) => (d.addedOn ? shortDate(lang, `${d.addedOn}T00:00:00Z`) : "—");

  return (
    <div className={styles.root}>
      <DocumentsHead title={title} subtitle={dict.subtitle} />

      <section className={`${rq.stats} ${styles.stats}`} aria-label={dict.stats.label}>
        {cards.filter((c) => !live || c.key !== "downloaded").map(({ key, Icon, v, label }) => (
          <div key={key} className={`${rq.stat} ${rq.stat_total}`} data-testid={`stat-${key}`} title={key === "downloaded" ? dict.stats.downloadedNote : undefined}>
            <span className={rq.statIcon}><Icon size={28} aria-hidden="true" /></span>
            <div><span>{label}</span><strong>{v}</strong></div>
          </div>
        ))}
      </section>

      {!live && <div className={styles.upload}>
        <button type="button" className={rq.btnGold} aria-describedby={note === "upload" ? "dc-note" : undefined} onClick={() => setNote("upload")}>
          <Upload size={22} aria-hidden="true" />{dict.upload}
        </button>
      </div>}

      <ul className={`${rq.tabs} ${styles.tabs}`} aria-label={dict.tabsLabel}>
        {(["all", ...DOC_CATEGORIES] as const).map((c) => {
          const Icon = CAT_ICONS[c];
          return <li key={c}><button type="button" aria-pressed={category === c} onClick={() => reset(setCategory)(c)}><Icon size={20} aria-hidden="true" />{dict.tabs[c]} ({countByCategory(rows, c)})</button></li>;
        })}
      </ul>

      <div className={styles.filters}>
        <label className={`${rq.search} ${styles.search}`}>
          <span className={rq.srOnly}>{dict.searchLabel}</span>
          <Search size={20} aria-hidden="true" />
          <input type="search" value={query} placeholder={dict.search} onChange={(e) => reset(setQuery)(e.target.value)} />
        </label>
        <Select id="dc-type" label={dict.typeLabel} value={type} set={reset(setType)} options={[["all", dict.allOption], ...DOC_TYPES.map((t): [DocType, string] => [t, dict.types[t]])]} />
        <Select id="dc-vis" label={dict.visibilityLabel} value={visibility} set={reset(setVisibility)} options={[["all", dict.allOption], ...DOC_VISIBILITIES.map((v): [DocVisibility, string] => [v, dict.visibility[v]])]} />
        <Select id="dc-sort" label={dict.sortLabel} value={sort} set={reset(setSort)} options={DOC_SORTS.map((s): [DocSort, string] => [s, dict.sorts[s]])} />
      </div>

      {note && <p id="dc-note" role="status" className={styles.note}>{note === "upload" ? dict.uploadNote : note}</p>}

      {filtered.length === 0 ? (
        <div className={rq.empty} role="status">
          <Search size={36} aria-hidden="true" /><strong>{dict.noMatch.title}</strong><p>{dict.noMatch.text}</p>
          <button type="button" className={rq.btnOutline} onClick={clear}>{dict.noMatch.clear}</button>
        </div>
      ) : (
        <>
          <div className={styles.tableWrap}>
            <table aria-label={dict.listLabel} data-testid="documents-table">
              <thead>
                <tr>{(["no", "name", "category", "visibility", "added", "size", "actions"] as const).map((k) => <th key={k} scope="col">{dict.columns[k]}</th>)}</tr>
              </thead>
              <tbody>
                {shown.map((d, i) => {
                  const CatIcon = CAT_ICONS[d.category];
                  return (
                    <tr key={d.id}>
                      <td>{(current - 1) * size + i + 1}</td>
                      <td><div className={styles.nameCell}><FileIcon type={d.type} /><div><strong>{d.title}</strong><small>{d.description}</small>{idLine(d) && <small>{idLine(d)}</small>}</div></div></td>
                      <td><span className={styles.cat}><CatIcon size={16} aria-hidden="true" />{dict.tabs[d.category]}</span></td>
                      <td><Visibility v={d.visibility} label={dict.visibility[d.visibility]} /></td>
                      <td>{added(d)}</td>
                      <td>{formatSize(d.sizeKb)}</td>
                      <td><div className={styles.rowActions}><Actions d={d} dict={dict} act={act} /></div></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <ul className={styles.cards} aria-label={dict.listLabel} data-testid="documents-cards">
            {shown.map((d) => (
              <li key={d.id} className={styles.card}>
                <FileIcon type={d.type} />
                <div className={styles.cardBody}>
                  <div className={styles.cardTop}><h3>{d.title}</h3><Visibility v={d.visibility} label={dict.visibility[d.visibility]} /></div>
                  <p className={styles.desc}>{d.description}</p>
                  {idLine(d) && <p className={styles.desc}>{idLine(d)}</p>}
                  <p className={styles.meta}>
                    <span><FileText size={16} aria-hidden="true" />{added(d)}</span>
                    <span><FileText size={16} aria-hidden="true" />{formatSize(d.sizeKb)}</span>
                  </p>
                  <div className={styles.cardActions}><Actions d={d} dict={dict} act={act} /></div>
                </div>
              </li>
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
        </>
      )}
    </div>
  );
}
