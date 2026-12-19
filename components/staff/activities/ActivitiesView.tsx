"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Activity, AlertTriangle, Briefcase, Calendar, CheckCircle2, CircleAlert, Database, Eye, FileText, FolderKanban, Globe, HandCoins, IdCard, KeyRound, ListFilter, MapPin, Monitor, Search, ShieldCheck, Store, User, UsersRound, Wallet, X, Fingerprint, Info, type LucideIcon } from "lucide-react";
import { CountryFlag } from "@/components/shared/CountryFlag";
import { DataTable, type Column, type TableChange } from "@/components/staff/data-table/DataTable";
import { ListSelect } from "@/components/staff/membership/ListSelect";
import { Sheet } from "@/components/staff/membership/Sheet";
import { PAGE_SIZES } from "@/lib/data/activity-shared";
import type { Activity as Entry, ActivityPage, ActivityQuery, CategoryKey } from "@/lib/data/activities";
import type { Dictionary } from "@/lib/i18n/get-dictionary";
import styles from "./Activities.module.css";

type Labels = Dictionary["staff"]["panel"]["activities"];
type Props = { lang: string; labels: Labels; query: ActivityQuery; data: ActivityPage };

const ICONS: Record<CategoryKey, LucideIcon> = { membership: IdCard, permissions: ShieldCheck, agents: UsersRound, private: Eye, account: KeyRound, payments: Wallet, funding: HandCoins, projects: FolderKanban, jobs: Briefcase, market: Store, documents: FileText, other: Activity };

const pretty = (s: string) => { const t = s.replace(/[._]/g, " ").trim(); return t.charAt(0).toUpperCase() + t.slice(1); };

export function ActivitiesView({ lang, labels: L, query, data }: Props) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState<Entry | null>(null);
  const [filters, setFilters] = useState(false);
  const [draft, setDraft] = useState(query);
  const [text, setText] = useState(query.q);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const g = L.log;
  const locale = lang === "sw" ? "sw-TZ" : "en-GB";
  const when = useMemo(() => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Dar_es_Salaam" }), [locale]);
  const dayFmt = useMemo(() => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Dar_es_Salaam" }), [locale]);
  const timeFmt = useMemo(() => new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Dar_es_Salaam" }), [locale]);
  const regionNames = useMemo(() => { try { return new Intl.DisplayNames([locale], { type: "region" }); } catch { return null; } }, [locale]);

  function go(patch: Record<string, string | number | null>) {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) { if (v === null || v === "" || v === undefined) next.delete(k); else next.set(k, String(v)); }
    if (!("page" in patch)) next.delete("page");
    for (const [k, d] of [["size", "10"], ["sort", "date"], ["dir", "desc"], ["page", "1"]]) if (next.get(k) === d) next.delete(k);
    start(() => router.replace(next.size ? `${path}?${next}` : path, { scroll: false }));
  }
  const onTable = (c: TableChange) => go({ ...(c.page !== undefined ? { page: c.page } : {}), ...(c.size !== undefined ? { size: c.size } : {}), ...(c.sort ? { sort: c.sort } : {}), ...(c.dir ? { dir: c.dir } : {}) });
  const typing = (v: string) => { setText(v); if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => go({ q: v.trim() || null }), 400); };
  const reset = () => { setText(""); go({ q: null, act: null, user: null, status: null, from: null, to: null }); };
  const badRange = !!query.from && !!query.to && query.from > query.to;
  const active = !!(query.q || query.category || query.user || query.status || query.from || query.to);

  const catOptions = [{ value: "", label: g.allActivities }, ...data.categories.map((c) => ({ value: c, label: (g.categories as Record<string, string>)[c] ?? c }))];
  const userOptions = [{ value: "", label: g.allUsers }, ...data.users.map((u) => ({ value: u.id, label: u.name }))];
  const statusOptions = [{ value: "", label: g.allStatus }, { value: "recorded", label: g.statuses.recorded }, { value: "failed", label: g.statuses.failed }];

  const act = (e: Entry) => g.actions[e.action] ?? pretty(e.action);
  const who = (e: Entry) => e.actor ?? (e.actorId ? g.unknownUser : g.system);
  const roleOf = (e: Entry) => (e.role ? g.roles[e.role] ?? e.role : e.actor ? null : g.system);
  const record = (e: Entry) => ({ type: pretty(e.entity), id: e.entityId ? e.entityId.slice(0, 8) : null });
  const ctry = (e: Entry) => e.countryName ?? (e.country ? regionNames?.of(e.country) ?? e.country : null);
  const badge = (e: Entry) => <span className={styles.badge} data-tone={e.status === "failed" ? "bad" : "ok"}>{g.statuses[e.status]}</span>;
  const nr = <span className={styles.none}>{g.notRecorded}</span>;

  const columns: Column<Entry>[] = [
    { key: "date", label: g.cols.date, sortKey: "date", render: (e) => <span className={styles.when}>{dayFmt.format(new Date(e.at))}<br />{timeFmt.format(new Date(e.at))}</span> },
    { key: "user", label: g.cols.user, render: (e) => <span className={styles.who}><strong>{who(e)}</strong>{roleOf(e) && <small>{roleOf(e)}</small>}</span> },
    { key: "activity", label: g.cols.activity, sortKey: "activity", render: act },
    { key: "record", label: g.cols.record, sortKey: "record", render: (e) => { const r = record(e); return <span className={styles.who}><strong>{r.type}</strong>{r.id && <small>{r.id}</small>}</span>; } },
    { key: "country", label: g.cols.country, render: (e) => <CountryFlag countryCode={e.country} countryName={ctry(e)} fallback={g.notRecorded} /> },
    { key: "city", label: g.cols.city, render: (e) => e.city ?? nr },
    { key: "device", label: g.cols.device, render: (e) => e.device ? <span className={styles.who}><strong>{e.device}</strong>{e.os && <small>{e.os}</small>}</span> : nr },
    { key: "browser", label: g.cols.browser, render: (e) => e.browser ?? nr },
    { key: "status", label: g.cols.status, render: badge },
    { key: "actions", label: g.cols.actions, align: "center", render: (e) => <button type="button" className={styles.eye} aria-label={`${g.view}: ${act(e)}`} onClick={() => setOpen(e)}><Eye size={16} aria-hidden="true" /></button> },
  ];

  const card = (e: Entry) => {
    const Icon = ICONS[e.category];
    const place = [ctry(e), e.city].filter(Boolean).join(" · ");
    const dev = [e.device && e.os ? `${e.device} (${e.os})` : e.device, e.browser].filter(Boolean).join(" · ");
    return (
      <span className={styles.mcard}>
        <span className={styles.mtile}><Icon size={22} aria-hidden="true" /></span>
        <span className={styles.mbody}>
          <span className={styles.mtop}><strong>{act(e)}</strong>{badge(e)}</span>
          <span className={styles.mline}>{who(e)} · {when.format(new Date(e.at))}</span>
          <span className={styles.mline}><MapPin size={13} aria-hidden="true" /> {place || g.notRecorded}</span>
          <span className={styles.mline}><Monitor size={13} aria-hidden="true" /> {dev || g.notRecorded}</span>
        </span>
      </span>
    );
  };

  const fields = (v: ActivityQuery, set: (p: Partial<ActivityQuery>) => void) => (
    <>
      <ListSelect label={g.activity} value={v.category} options={catOptions} placeholder={g.allActivities} onChange={(x) => set({ category: x })} />
      <ListSelect label={g.user} value={v.user} options={userOptions} placeholder={g.allUsers} onChange={(x) => set({ user: x })} />
      <ListSelect label={g.status} value={v.status} options={statusOptions} placeholder={g.allStatus} onChange={(x) => set({ status: x })} />
      <label className={styles.date}><span>{g.from}</span><span className={styles.dateBox}><Calendar size={15} aria-hidden="true" /><input type="date" value={v.from} max={v.to || undefined} onChange={(e) => set({ from: e.target.value })} /></span></label>
      <label className={styles.date}><span>{g.to}</span><span className={styles.dateBox}><Calendar size={15} aria-hidden="true" /><input type="date" value={v.to} min={v.from || undefined} onChange={(e) => set({ to: e.target.value })} /></span></label>
    </>
  );

  return (
    <section className={styles.panel} aria-labelledby="act-title">
      <header className={styles.head}>
        <span className={styles.icon}><ListFilter size={22} aria-hidden="true" /></span>
        <div><h2 id="act-title">{g.title}</h2><p>{g.note}</p></div>
        <button type="button" className={styles.filterBtn} aria-label={g.filters} onClick={() => { setDraft(query); setFilters(true); }}><ListFilter size={18} aria-hidden="true" />{active && <i className={styles.dot} />}</button>
      </header>

      <form className={styles.toolbar} role="search" onSubmit={(e) => { e.preventDefault(); if (timer.current) clearTimeout(timer.current); go({ q: text.trim() || null }); }}>
        <label className={styles.search}><span className={styles.sr}>{g.searchLabel}</span><Search size={17} aria-hidden="true" />
          <input type="search" value={text} placeholder={g.search} onChange={(e) => typing(e.target.value)} />
        </label>
        <div className={styles.desk}>
          {fields(query, (p) => go({ ...("category" in p ? { act: p.category || null } : {}), ..."user" in p ? { user: p.user || null } : {}, ..."status" in p ? { status: p.status || null } : {}, ..."from" in p ? { from: p.from || null } : {}, ..."to" in p ? { to: p.to || null } : {} }))}
          <button type="button" className={styles.reset} onClick={reset} disabled={!active}>{g.reset}</button>
        </div>
      </form>
      {badRange && <p className={styles.err} role="alert">{g.badRange}</p>}

      <DataTable
        columns={columns} rows={data.rows} rowId={(e) => e.id} total={data.total} page={query.page} pageSize={query.size} pageSizes={PAGE_SIZES}
        sort={{ key: query.sort, dir: query.dir }} labels={g.table} card={card} onChange={onTable} loading={pending} onRowOpen={setOpen}
      />

      <Sheet open={filters} title={g.filters} closeLabel={L.details.close} onClose={() => setFilters(false)}>
        <div className={styles.sheet}>
          {fields(draft, (p) => setDraft((d) => ({ ...d, ...p })))}
          <div className={styles.sheetBtns}>
            <button type="button" className={styles.reset} onClick={() => { setFilters(false); reset(); }}>{g.reset}</button>
            <button type="button" className={styles.apply} disabled={!!draft.from && !!draft.to && draft.from > draft.to}
              onClick={() => { setFilters(false); go({ act: draft.category || null, user: draft.user || null, status: draft.status || null, from: draft.from || null, to: draft.to || null }); }}>{g.apply}</button>
          </div>
        </div>
      </Sheet>

      <Drawer entry={open} onClose={() => setOpen(null)} labels={L} act={open ? act(open) : ""} who={open ? who(open) : ""} role={open ? roleOf(open) : null} country={open ? ctry(open) : null} when={(d) => `${when.format(new Date(d))} (${L.details.tz})`} nr={nr} />
    </section>
  );
}

function Drawer({ entry: e, onClose, labels: L, act, who, role, country, when, nr }: { entry: Entry | null; onClose: () => void; labels: Labels; act: string; who: string; role: string | null; country: string | null; when: (d: string) => string; nr: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const last = useRef<Element | null>(null);
  const d = L.details, g = L.log;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (e && !el.open) { last.current = document.activeElement; el.showModal(); }
    if (!e && el.open) { el.close(); (last.current as HTMLElement | null)?.focus?.(); }
  }, [e]);
  const failed = e?.status === "failed";
  const rows: { Icon: LucideIcon; label: string; value: React.ReactNode }[] = e ? [
    { Icon: Calendar, label: d.date, value: when(e.at) },
    { Icon: User, label: d.user, value: <>{who}{e.actorId && <small className={styles.sub}>{d.account}: {e.actorId}</small>}</> },
    { Icon: ShieldCheck, label: d.role, value: role ?? nr },
    { Icon: Activity, label: d.activity, value: <>{act}<small className={styles.sub}>{d.event}: {e.action}</small></> },
    { Icon: Database, label: d.record, value: <>{pretty(e.entity)}{e.entityId && <small className={styles.sub}>{e.entityId}</small>}</> },
    { Icon: MapPin, label: d.location, value: country || e.city || e.region ? <span className={styles.loc}><CountryFlag countryCode={e.country} countryName={country} fallback={g.notRecorded} />{[e.city, e.region].filter(Boolean).length > 0 && <small className={styles.sub}>{[e.city, e.region].filter(Boolean).join(", ")}</small>}</span> : nr },
    { Icon: Monitor, label: d.device, value: e.device ? [e.device, e.os && `(${e.os})`].filter(Boolean).join(" ") : nr },
    { Icon: Globe, label: d.browser, value: e.browser ?? nr },
    { Icon: Fingerprint, label: d.ip, value: e.ip ?? nr },
    { Icon: failed ? CircleAlert : CheckCircle2, label: d.status, value: <span className={styles.badge} data-tone={failed ? "bad" : "ok"}>{g.statuses[e.status]}</span> },
  ] : [];
  return (
    <dialog ref={ref} className={styles.drawer} aria-labelledby="act-d-title" onCancel={(ev) => { ev.preventDefault(); onClose(); }} onClick={(ev) => { if (ev.target === ref.current) onClose(); }}>
      {e && (
        <>
          <header className={styles.dhead}><h2 id="act-d-title">{d.title}</h2><button type="button" className={styles.x} aria-label={d.close} onClick={onClose} autoFocus><X size={22} aria-hidden="true" /></button></header>
          <div className={styles.dbody}>
            <div className={styles.banner} data-tone={failed ? "bad" : "ok"}>{failed ? <AlertTriangle size={26} aria-hidden="true" /> : <CheckCircle2 size={26} aria-hidden="true" />}<span><strong>{act}</strong><small>{failed ? d.bannerFailed : d.bannerRecorded}</small></span></div>
            <dl className={styles.facts}>{rows.map((r) => <div key={r.label}><r.Icon size={18} aria-hidden="true" /><dt>{r.label}</dt><dd>{r.value}</dd></div>)}</dl>
            <div className={styles.notes}><strong><Info size={16} aria-hidden="true" /> {d.notes}</strong>
              {e.details.length ? <ul>{e.details.map((x) => <li key={x.key}><b>{x.key}:</b> {x.value}</li>)}</ul> : <p>{d.noNotes}</p>}
            </div>
          </div>
        </>
      )}
    </dialog>
  );
}
