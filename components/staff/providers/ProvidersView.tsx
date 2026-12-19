"use client";

import { useMemo, useState } from "react";
import { Ban, CheckCircle2, Download, Handshake, Eye, EyeOff, FileText, ListFilter, Plus, Search, ShieldAlert, Users } from "lucide-react";
import { DataTable, type Column, type TableChange } from "@/components/staff/data-table/DataTable";
import { DashboardStats, type Stat } from "@/components/staff/dashboard/DashboardStatCard";
import { ListSelect } from "@/components/staff/membership/ListSelect";
import { Sheet } from "@/components/staff/membership/Sheet";
import { PAGE_SIZES } from "@/lib/data/activity-shared";
import type { ProviderCategory, StaffProvider } from "@/lib/data/staff";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { DetailsForm, StatusForm, type Common, type Dict } from "../ProvidersAdmin";
import styles from "./Providers.module.css";

type Tab = "all" | "published" | "unverified" | "draft" | "suspended";
type TableDict = Dictionary["staff"]["panel"]["activities"]["log"]["table"];
const TABS: Tab[] = ["all", "published", "unverified", "draft", "suspended"];
const BLANK: StaffProvider = { id: "", name: "", category: "", descSw: "", descEn: "", region: null, district: null, phone: "", email: "", contactPublic: false, verification: "unverified", publication: "draft", createdAt: "", isSample: false };

const inTab = (r: StaffProvider, t: Tab) =>
  t === "all" ? true : t === "published" ? r.publication === "published" && r.verification !== "suspended" : t === "unverified" ? r.verification === "unverified" : t === "draft" ? r.publication === "draft" : r.verification === "suspended";

export function ProvidersView({ lang, d, c, labels, rows, categories }: { lang: Locale; d: Dict; c: Common; labels: TableDict; rows: StaffProvider[]; categories: ProviderCategory[] }) {
  const u = d.ui;
  const [tab, setTab] = useState<Tab>("all");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [ver, setVer] = useState("");
  const [pub, setPub] = useState("");
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const [dir, setDir] = useState<"asc" | "desc">("desc");
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [sheet, setSheet] = useState(false);
  const locale = lang === "sw" ? "sw-TZ" : "en-GB";
  const fmt = useMemo(() => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Dar_es_Salaam" }), [locale]);
  const catName = (key: string) => { const f = categories.find((x) => x.key === key); return f ? (lang === "sw" ? f.nameSw : f.nameEn) : key; };
  const count = (t: Tab) => rows.filter((r) => inTab(r, t)).length;

  const found = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = rows.filter((r) => inTab(r, tab) && (!cat || r.category === cat) && (!ver || r.verification === ver) && (!pub || r.publication === pub)
      && (!needle || [r.name, catName(r.category), r.phone, r.email].some((v) => v.toLowerCase().includes(needle))));
    return list.sort((a, b) => (dir === "asc" ? 1 : -1) * a.createdAt.localeCompare(b.createdAt));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, tab, q, cat, ver, pub, dir]);
  const pages = Math.max(1, Math.ceil(found.length / size));
  const current = Math.min(page, pages);
  const shown = found.slice((current - 1) * size, current * size);
  const active = !!(q || cat || ver || pub);
  const reset = () => { setQ(""); setCat(""); setVer(""); setPub(""); setPage(1); };
  const opened = rows.find((r) => r.id === openId) ?? null;

  const stats: Stat[] = [
    { key: "t", Icon: Users, tone: "green", label: u.kpi.total, value: rows.length },
    { key: "p", Icon: CheckCircle2, tone: "green", label: u.kpi.published, value: count("published"), note: u.kpi.published2 },
    { key: "u", Icon: ShieldAlert, tone: "gold", label: u.kpi.unverified, value: count("unverified"), note: u.kpi.unverified2 },
    { key: "d", Icon: FileText, tone: "grey", label: u.kpi.drafts, value: count("draft"), note: u.kpi.drafts2 },
    { key: "s", Icon: Ban, tone: "red", label: u.kpi.suspended, value: count("suspended"), note: u.kpi.suspended2 },
  ];

  const verBadge = (r: StaffProvider) => <span className={styles.badge} data-tone={r.verification === "verified" ? "ok" : r.verification === "suspended" ? "bad" : "wait"}>{d.verification[r.verification as keyof Dict["verification"]] ?? r.verification}</span>;
  const pubBadge = (r: StaffProvider) => r.publication === "published" && r.verification !== "suspended"
    ? <span className={styles.badge} data-tone="ok"><Eye size={12} aria-hidden="true" /> {u.visible}</span> : <span className={styles.badge} data-tone="grey"><EyeOff size={12} aria-hidden="true" /> {u.hidden}</span>;
  const statusBadge = (r: StaffProvider) => <span className={styles.badge} data-tone={r.publication === "published" ? "ok" : r.publication === "draft" ? "wait" : "grey"}>{d.publication[r.publication as keyof Dict["publication"]] ?? r.publication}</span>;
  const initials = (n: string) => n.replace(/^DEMO\s+/, "").split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  const contact = (r: StaffProvider) => r.phone || r.email ? <span className={styles.sub2}><span>{r.phone || r.email}</span>{!r.contactPublic && <small>{u.contactHidden}</small>}</span> : "-";
  const who = (r: StaffProvider) => <span className={styles.who}><span className={styles.avatar} aria-hidden="true">{initials(r.name)}</span><span className={styles.sub2}><strong>{r.name}{r.isSample && <em className={styles.demo}>{u.demo}</em>}</strong>{(lang === "sw" ? r.descSw : r.descEn) && <small>{(lang === "sw" ? r.descSw : r.descEn).slice(0, 60)}</small>}</span></span>;

  const columns: Column<StaffProvider>[] = [
    { key: "provider", label: u.cols.provider, render: who },
    { key: "category", label: u.cols.category, render: (r) => catName(r.category) },
    { key: "contact", label: u.cols.contact, render: contact },
    { key: "location", label: u.cols.location, render: () => <span className={styles.none}>{u.notSet}</span> },
    { key: "verification", label: u.cols.verification, render: verBadge },
    { key: "visibility", label: u.cols.visibility, render: pubBadge },
    { key: "added", label: u.cols.added, sortKey: "added", render: (r) => (r.createdAt ? fmt.format(new Date(r.createdAt)) : "-") },
    { key: "status", label: u.cols.status, render: statusBadge },
    { key: "actions", label: u.cols.actions, align: "center", render: (r) => <button type="button" className={styles.open} onClick={() => setOpenId(r.id)}>{u.open}</button> },
  ];
  const card = (r: StaffProvider) => (
    <span className={styles.mcard}>
      {who(r)}
      <span className={styles.mrow}>{catName(r.category)}</span>
      <span className={styles.mrow}>{verBadge(r)}{pubBadge(r)}{statusBadge(r)}</span>
    </span>
  );
  /** Exports exactly the rows the staff member can already see in the current filtered list. */
  const exportCsv = () => {
    const esc = (v: string) => (/^[=+\-@]/.test(v) ? `'${v}` : v).replace(/"/g, '""');
    const head = [u.cols.provider, u.cols.category, d.phone.split(" (")[0], d.email.split(" (")[0], u.cols.verification, u.cols.status, u.cols.added];
    const lines = found.map((r) => [r.name, catName(r.category), r.phone, r.email, d.verification[r.verification as keyof Dict["verification"]] ?? r.verification, d.publication[r.publication as keyof Dict["publication"]] ?? r.publication, r.createdAt.slice(0, 10)].map((v) => `"${esc(v)}"`).join(","));
    const url = URL.createObjectURL(new Blob(["\ufeff" + [head.map((h) => `"${esc(h)}"`).join(","), ...lines].join("\r\n")], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = "service-providers.csv"; a.click(); URL.revokeObjectURL(url);
  };
  const onTable = (t: TableChange) => { if (t.size) setSize(t.size); if (t.page) setPage(t.page); if (t.dir) setDir(t.dir); };
  const catOptions = [{ value: "", label: u.allCategories }, ...categories.map((x) => ({ value: x.key, label: lang === "sw" ? x.nameSw : x.nameEn }))];
  const verOptions = [{ value: "", label: u.allVerification }, ...(["unverified", "verified", "suspended"] as const).map((v) => ({ value: v, label: d.verification[v] }))];
  const pubOptions = [{ value: "", label: u.allPublication }, ...(["draft", "published", "archived"] as const).map((v) => ({ value: v, label: d.publication[v] }))];
  const filterFields = (
    <>
      <ListSelect label={d.category} value={cat} options={catOptions} placeholder={u.allCategories} onChange={(v) => { setCat(v); setPage(1); }} />
      <ListSelect label={u.cols.verification} value={ver} options={verOptions} placeholder={u.allVerification} onChange={(v) => { setVer(v); setPage(1); }} />
      <ListSelect label={u.cols.visibility} value={pub} options={pubOptions} placeholder={u.allPublication} onChange={(v) => { setPub(v); setPage(1); }} />
    </>
  );

  return (
    <>
      <DashboardStats stats={stats} label={u.title} five />
      <section className={styles.panel}>
        <header className={styles.head}>
          <span className={styles.headIcon}><Handshake size={26} aria-hidden="true" /></span>
          <div><h2>{u.sectionTitle}</h2><p>{u.sectionText}</p></div>
          <button type="button" className={styles.export} onClick={exportCsv} disabled={found.length === 0}><Download size={16} aria-hidden="true" />{u.export}</button>
        </header>
        <div role="tablist" aria-label={u.title} className={styles.tabs}>
          {TABS.map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} className={styles.tab} onClick={() => { setTab(t); setPage(1); }}>{u.tabs[t]} <b>{count(t)}</b></button>
          ))}
        </div>
        <div className={styles.bar}>
          <label className={styles.search}><span className={styles.sr}>{u.search}</span><Search size={17} aria-hidden="true" />
            <input type="search" value={q} placeholder={u.search} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></label>
          <button type="button" className={styles.filterBtn} aria-label={u.filters} onClick={() => setSheet(true)}><ListFilter size={18} aria-hidden="true" />{active && <i className={styles.dot} />}</button>
          <button type="button" className={styles.add} aria-label={d.add} aria-haspopup="dialog" disabled={categories.length === 0} onClick={() => setAdding(true)}><Plus size={18} aria-hidden="true" /><span className={styles.addText}>{d.add}</span></button>
        </div>
        <div className={styles.desk}>{filterFields}<button type="button" className={styles.reset} onClick={reset} disabled={!active}>{u.reset}</button></div>
        {categories.length === 0 && <p className={styles.note} role="note">{d.noCategories}</p>}
        <DataTable columns={columns} rows={shown} rowId={(r) => r.id} total={found.length} page={current} pageSize={size} pageSizes={PAGE_SIZES}
          sort={{ key: "added", dir }} labels={{ ...labels, empty: rows.length === 0 ? d.empty : u.forbidden, summary: u.summary }} card={card} onChange={onTable} onRowOpen={(r) => setOpenId(r.id)} />
      </section>

      <Sheet open={sheet} title={u.filters} closeLabel={u.close} onClose={() => setSheet(false)}>
        <div className={styles.sheet}>{filterFields}<div className={styles.sheetBtns}><button type="button" className={styles.reset} onClick={() => { reset(); setSheet(false); }}>{u.reset}</button><button type="button" className={styles.apply} onClick={() => setSheet(false)}>{u.apply}</button></div></div>
      </Sheet>

      <Sheet open={adding} wide title={d.add} subtitle={u.addNote} closeLabel={u.close} onClose={() => setAdding(false)}>
        <DetailsForm row={BLANK} d={d} categories={categories} lang={lang} />
      </Sheet>

      <Sheet open={!!opened} wide title={opened?.name ?? ""} closeLabel={u.close} onClose={() => setOpenId(null)}>
        {opened && (
          <div className={styles.detail}>
            <section>
              <h3>{u.overview}</h3>
              <dl className={styles.facts}>
                <div><dt>{u.cols.category}</dt><dd>{catName(opened.category)}</dd></div>
                <div><dt>{u.cols.verification}</dt><dd>{verBadge(opened)}</dd></div>
                <div><dt>{u.cols.visibility}</dt><dd>{pubBadge(opened)}</dd></div>
                <div><dt>{u.cols.status}</dt><dd>{statusBadge(opened)}</dd></div>
                <div><dt>{u.cols.added}</dt><dd>{opened.createdAt ? fmt.format(new Date(opened.createdAt)) : "-"}</dd></div>
                <div><dt>{d.descSw}</dt><dd>{opened.descSw || "-"}</dd></div>
                <div><dt>{d.descEn}</dt><dd>{opened.descEn || "-"}</dd></div>
              </dl>
            </section>
            <section>
              <h3>{u.contactTitle}</h3>
              <dl className={styles.facts}>
                <div><dt>{d.phone.split(" (")[0]}</dt><dd>{opened.phone || "-"}</dd></div>
                <div><dt>{d.email.split(" (")[0]}</dt><dd>{opened.email || "-"}</dd></div>
              </dl>
              <p className={styles.consent} data-on={opened.contactPublic}>{opened.contactPublic ? u.consentYes : u.consentNo}</p>
            </section>
            <section><h3>{u.managementTitle}</h3><StatusForm key={`${opened.id}-${opened.verification}-${opened.publication}`} row={opened} d={d} c={c} /></section>
            <section><h3>{u.editTitle}</h3><DetailsForm key={opened.id} row={opened} d={d} categories={categories} lang={lang} /></section>
          </div>
        )}
      </Sheet>
    </>
  );
}
