"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Archive, Briefcase, CheckCircle2, Eye, FileEdit, Lock, Pencil, Plus } from "lucide-react";
import { shortDate } from "@/components/member/membership/format";
import { createClient } from "@/lib/supabase/client";
import { DEMO_APPLICATIONS, DEMO_EMPLOYERS, fmtDate, previewText } from "@/lib/staff/preview";
import { DataList } from "./preview/DataList";
import { Badge } from "./preview/Visuals";
import pv from "./preview/Preview.module.css";
import type { StaffVacancy } from "@/lib/data/staff";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import type { Locale } from "@/lib/i18n/config";
import { JOB_CATEGORIES, JOB_LEVELS, JOB_TYPES } from "@/lib/jobs/config";
import { AdminConfirmDialog } from "./ConfirmDialog";
import { AdminDataTable, type DataLabels } from "./DataTable";
import { AdminModal } from "./Modal";
import { DashboardStats } from "./dashboard/DashboardStatCard";
import styles from "./Staff.module.css";

type Dict = Dictionary["staff"]["panel"]["jobs"];
type Common = Dictionary["staff"]["panel"]["confirm"];
type JP = Dictionary["jobsPage"];
type Message = { tone: "ok" | "bad"; text: string } | null;
type Status = StaffVacancy["status"];
const SOON_DAYS = 7;
const todayIso = () => new Date().toISOString().slice(0, 10);
/** Published and closing within a week: derived from the closing date, never stored. */
const closingSoon = (r: StaffVacancy) => r.status === "published" && r.closesOn >= todayIso() && (Date.parse(r.closesOn) - Date.parse(todayIso())) / 86_400_000 <= SOON_DAYS;
const tone = (s: Status) => (s === "published" ? "ok" : s === "draft" ? "wait" : "bad") as "ok" | "bad" | "wait";

const EMPTY = {
  category: "agribusiness", job_type: "fulltime", level: "entry", region: "", employer_name: "", openings: "1", salary: "", skills: "", closes_on: "", apply_url: "",
  title_sw: "", title_en: "", summary_sw: "", summary_en: "", duties_sw: "", duties_en: "", requirements_sw: "", requirements_en: "",
  employer_info_sw: "", employer_info_en: "", instructions_sw: "", instructions_en: "",
};
type Form = typeof EMPTY;
const fromRow = (r: StaffVacancy): Form => ({
  category: r.category, job_type: r.type, level: r.level, region: r.region, employer_name: r.employer, openings: String(r.openings), salary: r.salary, skills: r.skills, closes_on: r.closesOn, apply_url: r.applyUrl,
  title_sw: r.titleSw, title_en: r.titleEn, summary_sw: r.summarySw, summary_en: r.summaryEn, duties_sw: r.dutiesSw, duties_en: r.dutiesEn, requirements_sw: r.requirementsSw, requirements_en: r.requirementsEn,
  employer_info_sw: r.employerInfoSw, employer_info_en: r.employerInfoEn, instructions_sw: r.instructionsSw, instructions_en: r.instructionsEn,
});

/** Create or edit one vacancy. Required fields and the closing date are checked here for a clear message; the database checks them again and enforces the permission. */
function VacancyForm({ lang, id, initial, d, jp, onSaved, preview = false }: { lang: Locale; id: string | null; initial: Form; d: Dict; jp: JP; onSaved: (message: string) => void; preview?: boolean }) {
  const router = useRouter();
  const [v, setV] = useState<Form>(initial);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setV((x) => ({ ...x, [k]: e.target.value }));
  const today = new Date().toISOString().slice(0, 10);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    const required = [v.region, v.employer_name, v.closes_on, v.title_sw, v.title_en, v.summary_sw, v.summary_en];
    if (required.some((x) => !x.trim())) return setMessage({ tone: "bad", text: d.missing });
    if (v.closes_on < today) return setMessage({ tone: "bad", text: d.badDate });
    if (v.apply_url.trim() && !/^https:\/\/\S+$/.test(v.apply_url.trim())) return setMessage({ tone: "bad", text: d.badUrl });
    if (preview) return setMessage({ tone: "ok", text: previewText(lang).jobs.previewOnly });
    setBusy(true);
    const { error } = await createClient().rpc("staff_save_job_vacancy" as never, { p_id: id, p_data: { ...v, openings: Math.max(1, Number(v.openings) || 1) } } as never);
    setBusy(false);
    if (error) return setMessage({ tone: "bad", text: d.failed });
    router.refresh();
    onSaved(id ? d.savedEdit : d.saved);
  };
  const f = d.f;
  const text = (k: keyof Form, label: string, max: number) => <label>{label}<input value={v[k]} maxLength={max} onChange={set(k)} /></label>;
  const area = (k: keyof Form, label: string, max: number, rows = 3) => <label>{label}<textarea rows={rows} maxLength={max} value={v[k]} onChange={set(k)} /></label>;
  const pick = (k: keyof Form, label: string, options: readonly string[], names: Record<string, string>) => (
    <label>{label}<select value={v[k]} onChange={set(k)}>{options.map((o) => <option key={o} value={o}>{names[o] ?? o}</option>)}</select></label>
  );
  return (
    <form className={styles.form} onSubmit={submit} noValidate aria-label={id ? d.editTitle : d.newTitle}>
      <p className={styles.callout}>{d.people}</p>
      <h3>{d.groups.basics}</h3>
      {pick("category", f.category, JOB_CATEGORIES, jp.categories as Record<string, string>)}
      {pick("job_type", f.type, JOB_TYPES, jp.types as Record<string, string>)}
      {pick("level", f.level, JOB_LEVELS, jp.levels as Record<string, string>)}
      {text("region", f.region, 80)}
      {text("employer_name", f.employer, 160)}
      <label>{f.openings}<input type="number" min={1} max={999} value={v.openings} onChange={set("openings")} /></label>
      {text("salary", f.salary, 120)}
      {text("skills", f.skills, 500)}
      <label>{f.closesOn}<input type="date" value={v.closes_on} min={today} onChange={set("closes_on")} /></label>
      <h3>{d.groups.texts}</h3>
      {text("title_sw", f.titleSw, 160)}
      {text("title_en", f.titleEn, 160)}
      {area("summary_sw", f.summarySw, 400, 2)}
      {area("summary_en", f.summaryEn, 400, 2)}
      {area("duties_sw", f.dutiesSw, 3000)}
      {area("duties_en", f.dutiesEn, 3000)}
      {area("requirements_sw", f.requirementsSw, 3000)}
      {area("requirements_en", f.requirementsEn, 3000)}
      {area("employer_info_sw", f.employerInfoSw, 1000, 2)}
      {area("employer_info_en", f.employerInfoEn, 1000, 2)}
      <h3>{d.groups.apply}</h3>
      {area("instructions_sw", f.instructionsSw, 1500, 2)}
      {area("instructions_en", f.instructionsEn, 1500, 2)}
      {text("apply_url", f.applyUrl, 500)}
      <div className={styles.actionRow}>
        <button type="submit" className={`${styles.btn} ${styles.btnPrimary}`} disabled={busy}>{busy ? d.saving : d.save}</button>
      </div>
      {message && <p role="status" className={styles.msg} data-tone={message.tone}>{message.text}</p>}
    </form>
  );
}

/** One vacancy: its facts, edit, and the status moves allowed from where it is. Publishing, closing and archiving each ask first. */
function VacancyDetail({ row, lang, d, c, jp, startEditing = false, preview = false }: { row: StaffVacancy; lang: Locale; d: Dict; c: Common; jp: JP; startEditing?: boolean; preview?: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState(startEditing);
  const [asking, setAsking] = useState<"published" | "closed" | "archived" | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const day = (iso: string) => (iso ? shortDate(lang, `${iso.slice(0, 10)}T00:00:00Z`) : "-");
  const change = async (status: "published" | "closed" | "archived") => {
    setAsking(null); setMessage(null);
    if (preview) return setMessage({ tone: "ok", text: previewText(lang).jobs.previewOnly });
    setBusy(true);
    const { error } = await createClient().rpc("staff_set_job_vacancy_status" as never, { p_id: row.id, p_status: status } as never);
    setBusy(false);
    if (error) return setMessage({ tone: "bad", text: d.failed });
    setMessage({ tone: "ok", text: status === "published" ? d.publishedNow : status === "closed" ? d.closedNow : d.archivedNow });
    router.refresh();
  };
  const confirmText = { published: [d.confirmPublishTitle, d.confirmPublishText], closed: [d.confirmCloseTitle, d.confirmCloseText], archived: [d.confirmArchiveTitle, d.confirmArchiveText] } as const;
  if (editing) return <VacancyForm lang={lang} preview={preview} id={row.id} initial={fromRow(row)} d={d} jp={jp} onSaved={(t) => { setEditing(false); setMessage({ tone: "ok", text: t }); }} />;
  const title = lang === "sw" ? row.titleSw : row.titleEn;
  const summary = lang === "sw" ? row.summarySw : row.summaryEn;
  return (
    <>
      {message && <p role="status" className={styles.banner} data-tone={message.tone}>{message.text}</p>}
      <section className={styles.payCard} aria-label={title}>
        <div className={styles.paySummary}>
          <div><small>{d.cols.title}</small><strong style={{ fontSize: "1.25rem" }}>{title}</strong><span>{row.employer}</span></div>
          <span className={styles.badge} data-tone={tone(row.status)}>{d.statusLabels[row.status]}</span>
        </div>
        <dl className={styles.facts}>
          <div><dt>{d.f.category}</dt><dd>{(jp.categories as Record<string, string>)[row.category] ?? row.category}</dd></div>
          <div><dt>{d.f.type}</dt><dd>{(jp.types as Record<string, string>)[row.type] ?? row.type}</dd></div>
          <div><dt>{d.f.level}</dt><dd>{(jp.levels as Record<string, string>)[row.level] ?? row.level}</dd></div>
          <div><dt>{d.f.region}</dt><dd>{row.region}</dd></div>
          <div><dt>{d.f.openings}</dt><dd>{row.openings}</dd></div>
          <div><dt>{d.f.closesOn}</dt><dd>{day(row.closesOn)}</dd></div>
          {row.publishedAt && <div><dt>{d.publishedOn}</dt><dd>{day(row.publishedAt)}</dd></div>}
          {row.createdBy && <div><dt>{d.createdBy}</dt><dd>{row.createdBy}</dd></div>}
        </dl>
        {summary && <p>{summary}</p>}
      </section>
      <div className={styles.actionRow}>
        {row.status !== "archived" && <button type="button" className={styles.btn} disabled={busy} onClick={() => setEditing(true)}>{d.edit}</button>}
        {(row.status === "draft" || row.status === "closed") && <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} disabled={busy} onClick={() => setAsking("published")}>{row.status === "closed" ? d.reopen : d.publish}</button>}
        {row.status === "published" && <button type="button" className={styles.btn} disabled={busy} onClick={() => setAsking("closed")}>{d.close}</button>}
        {(row.status === "draft" || row.status === "closed") && <button type="button" className={styles.btn} disabled={busy} onClick={() => setAsking("archived")}>{d.archive}</button>}
      </div>
      <AdminConfirmDialog open={asking !== null} title={asking ? confirmText[asking][0] : ""} text={asking ? confirmText[asking][1] : ""} yes={c.yes} no={c.no} onYes={() => asking && void change(asking)} onNo={() => setAsking(null)} />
    </>
  );
}

/** Overview: every figure is counted from the vacancy rows the database returned. Applications are not tracked, so that column says so. */
function JobsOverview({ rows, lang, d, onAll, onOpen }: { rows: StaffVacancy[]; lang: Locale; d: Dict; onAll: () => void; onOpen: (id: string, edit: boolean) => void }) {
  const n = (s: Status) => rows.filter((r) => r.status === s).length;
  const day = (iso: string) => (iso ? shortDate(lang, `${iso.slice(0, 10)}T00:00:00Z`) : "-");
  const title = (r: StaffVacancy) => (lang === "sw" ? r.titleSw : r.titleEn);
  const o = d.ov, c = d.cols2;
  const latest = [...rows].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);
  return (
    <div className={styles.overview}>
      <DashboardStats label={o.stats} stats={[
        { key: "t", Icon: Briefcase, label: o.total, value: rows.length },
        { key: "p", Icon: CheckCircle2, label: o.published, value: n("published") },
        { key: "d", Icon: FileEdit, label: o.drafts, value: n("draft") },
        { key: "c", Icon: Lock, label: o.closed, value: n("closed") },
        { key: "a", Icon: Archive, label: o.archived, value: n("archived") },
      ]} />
      <section className={styles.payCard} aria-labelledby="jobs-latest">
        <div className={styles.cardHead}><h3 id="jobs-latest">{d.latestTitle}</h3><button type="button" className={styles.linkBtn} onClick={onAll}>{o.viewAll}</button></div>
        {latest.length === 0 ? <p className={styles.muted}>{o.none}</p> : (
          <div className={styles.tableScroll}>
            <table className={styles.miniTable}>
              <thead><tr><th>{c.title}</th><th>{c.employer}</th><th>{c.location}</th><th>{c.deadline}</th><th>{c.applications}</th><th>{c.status}</th><th>{c.actions}</th></tr></thead>
              <tbody>
                {latest.map((r) => (
                  <tr key={r.id}>
                    <td><strong>{title(r)}</strong></td><td>{r.employer}</td><td>{r.region}</td><td>{day(r.closesOn)}</td><td className={styles.muted}>{d.appsNone}</td>
                    <td><span className={styles.badge} data-tone={closingSoon(r) ? "wait" : tone(r.status)}>{closingSoon(r) ? d.statusLabels.closingSoon : d.statusLabels[r.status]}</span></td>
                    <td className={styles.rowIcons}>
                      <button type="button" className={styles.iconBtn} aria-label={`${d.view}: ${title(r)}`} onClick={() => onOpen(r.id, false)}><Eye size={18} aria-hidden="true" /></button>
                      {r.status !== "archived" && <button type="button" className={styles.iconBtn} aria-label={`${d.editRow}: ${title(r)}`} onClick={() => onOpen(r.id, true)}><Pencil size={18} aria-hidden="true" /></button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export function JobsAdmin({ lang, d, c, labels, rows, jp, preview = false }: { lang: Locale; d: Dict; c: Common; labels: DataLabels; rows: StaffVacancy[]; jp: JP; preview?: boolean }) {
  const pt = previewText(lang);
  const [demo, setDemo] = useState<{ title: string; rows: string[][] } | null>(null);
  const [tab, setTab] = useState<"overview" | "all" | "employers" | "applications">("overview");
  const [detail, setDetail] = useState<{ id: string; edit: boolean } | null>(null);
  const [creating, setCreating] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const title = (r: StaffVacancy) => (lang === "sw" ? r.titleSw : r.titleEn);
  const day = (iso: string) => (iso ? shortDate(lang, `${iso.slice(0, 10)}T00:00:00Z`) : "-");
  const data = rows.map((r) => ({ id: r.id, filter: r.status, status: { label: closingSoon(r) ? d.statusLabels.closingSoon : d.statusLabels[r.status], tone: closingSoon(r) ? "wait" as const : tone(r.status) }, cells: { title: title(r), employer: r.employer, region: r.region, closes: day(r.closesOn) } }));
  return (
    <>
      {preview && <p className={pv.demo} role="note">{pt.jobs.demo}</p>}
      <div className={styles.tabsRow}>
        <div role="tablist" aria-label={d.tabs.label} className={styles.tabs}>
          {(["overview", "all", "employers", "applications"] as const).map((t) => <button key={t} type="button" role="tab" id={`jobs-tab-${t}`} aria-selected={tab === t} aria-controls="jobs-panel" className={styles.tab} onClick={() => setTab(t)}>{d.tabs[t]}</button>)}
        </div>
        <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} aria-haspopup="dialog" onClick={() => { setDone(null); setCreating(true); }}><Plus size={18} aria-hidden="true" /> {d.newVacancy}</button>
      </div>
      <p className={styles.muted}>{d.note}</p>
      {done && <p role="status" className={styles.banner} data-tone="ok">{done}</p>}
      <div id="jobs-panel" role="tabpanel" aria-labelledby={`jobs-tab-${tab}`}>
      {tab === "overview" ? <JobsOverview rows={rows} lang={lang} d={d} onAll={() => setTab("all")} onOpen={(id, edit) => setDetail({ id, edit })} />
      : tab === "employers" ? (
        <section className={pv.card}>
          <p className={pv.demo} role="note">{pt.jobs.demo}</p>
          <DataList rows={DEMO_EMPLOYERS.map((e) => ({ ...e }))} caption={pt.jobs.employers} empty={pt.none} cols={[
            { key: "name", label: pt.jobs.employer, render: (e) => <b>{e.name}</b> }, { key: "org", label: pt.jobs.org, render: (e) => e.org }, { key: "contact", label: pt.jobs.contact, render: (e) => e.contact },
            { key: "region", label: pt.jobs.location, render: (e) => e.region }, { key: "n", label: pt.jobs.count, render: (e) => e.vacancies },
            { key: "status", label: pt.jobs.status, render: (e) => <Badge tone={e.status === "active" ? "green" : "gray"}>{e.status === "active" ? pt.jobs.active : pt.jobs.inactive}</Badge> },
          ]} actions={(e) => <button type="button" className={pv.icon} aria-label={`${pt.view}: ${e.name}`} onClick={() => setDemo({ title: e.name, rows: [[pt.jobs.employer, e.name], [pt.jobs.org, e.org], [pt.jobs.contact, e.contact], [pt.jobs.location, e.region], [pt.jobs.count, String(e.vacancies)], [pt.jobs.status, e.status === "active" ? pt.jobs.active : pt.jobs.inactive]] })}><Eye size={18} aria-hidden="true" /></button>} />
        </section>
      ) : tab === "applications" ? (
        <section className={pv.card}>
          <p className={pv.demo} role="note">{pt.jobs.demo}</p>
          <DataList rows={DEMO_APPLICATIONS.map((a) => ({ ...a }))} caption={pt.jobs.applications} empty={pt.none} cols={[
            { key: "who", label: pt.jobs.applicant, render: (a) => <b>{a.applicant}</b> }, { key: "vac", label: pt.jobs.vacancy, render: (a) => a.vacancy }, { key: "date", label: pt.jobs.date, render: (a) => fmtDate(lang, a.date) },
            { key: "status", label: pt.jobs.status, render: (a) => <Badge tone={a.status === "shortlisted" ? "green" : a.status === "declined" ? "red" : a.status === "reviewing" ? "gold" : "blue"}>{pt.jobs.app[a.status]}</Badge> },
          ]} actions={(a) => <button type="button" className={pv.icon} aria-label={`${pt.view}: ${a.applicant}`} onClick={() => setDemo({ title: a.applicant, rows: [[pt.jobs.applicant, a.applicant], [pt.jobs.vacancy, a.vacancy], [pt.jobs.date, fmtDate(lang, a.date)], [pt.jobs.status, pt.jobs.app[a.status]]] })}><Eye size={18} aria-hidden="true" /></button>} />
        </section>
      )
      : rows.length === 0 ? <p className={styles.empty}>{d.empty}</p> : (
        <AdminDataTable
          columns={(["title", "employer", "region", "closes"] as const).map((key) => ({ key, label: d.cols[key] }))}
          rows={data}
          labels={labels}
          filters={(["draft", "published", "closed", "archived"] as const).map((value) => ({ value, label: d.statusLabels[value] }))}
          modalTitle={(id) => { const r = rows.find((x) => x.id === id); return r ? title(r) : d.editTitle; }}
          renderActions={(id) => { const r = rows.find((x) => x.id === id); return r ? <VacancyDetail row={r} lang={lang} d={d} c={c} jp={jp} preview={preview} /> : null; }}
        />
      )}
      </div>
      <AdminModal open={detail !== null} title={(() => { const r = rows.find((x) => x.id === detail?.id); return r ? title(r) : d.editTitle; })()} closeLabel={labels.close} onClose={() => setDetail(null)}>
        {detail && rows.find((x) => x.id === detail.id) && <VacancyDetail key={`${detail.id}-${detail.edit}`} row={rows.find((x) => x.id === detail.id)!} lang={lang} d={d} c={c} jp={jp} startEditing={detail.edit} preview={preview} />}
      </AdminModal>
      <AdminModal open={demo !== null} title={demo?.title ?? ""} closeLabel={labels.close} onClose={() => setDemo(null)}>
        {demo && <><p className={pv.demo} role="note">{pt.jobs.demo}</p><dl className={styles.facts}>{demo.rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></>}
      </AdminModal>
      <AdminModal open={creating} title={d.newTitle} closeLabel={labels.close} onClose={() => setCreating(false)}>
        <VacancyForm lang={lang} preview={preview} id={null} initial={EMPTY} d={d} jp={jp} onSaved={(t) => { setCreating(false); setDone(t); }} />
      </AdminModal>
    </>
  );
}
