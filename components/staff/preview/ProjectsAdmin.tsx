"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CheckCircle2, CirclePause, Clock3, Eye, FolderKanban, Pencil, PlayCircle, Plus, Upload } from "lucide-react";
import { AdminModal } from "@/components/staff/Modal";
import type { Locale } from "@/lib/i18n/config";
import { DEMO_DOCUMENTS, DEMO_FOLLOWUPS, DEMO_PROJECTS, DEMO_PROPOSALS, fmtDate, previewText, tzs, type ProjectStatus } from "@/lib/staff/preview";
import { DataList, MoreMenu, type Col } from "./DataList";
import styles from "./Preview.module.css";
import { Badge, Donut, DonutLegend, ProgressBar, STATUS_COLOR } from "./Visuals";

type Tab = "overview" | "all" | "proposals" | "followups" | "documents";
type P = ReturnType<typeof previewText>;
type Proj = (typeof DEMO_PROJECTS)[number];
const TABS: Tab[] = ["overview", "all", "proposals", "followups", "documents"];
const stageTone = (s: Proj["stage"]) => (s === "closed" ? "gray" : s === "implementation" ? "blue" : s === "approved" ? "green" : "gold") as "gray" | "blue" | "green" | "gold";

/** Add project, design preview: every field is real, nothing is stored, and the page says so. */
export function ProjectForm({ t, onClose, kind = "project" }: { t: P; onClose: () => void; kind?: "project" | "followup" | "update" }) {
  const [msg, setMsg] = useState(false);
  const f = t.form;
  return (
    <form className={styles.form} onSubmit={(e) => { e.preventDefault(); setMsg(true); }} aria-label={kind === "project" ? f.title : kind === "followup" ? f.add : f.update}>
      <p className={styles.note}>{f.note}</p>
      {kind === "project" ? (
        <>
          <label>{f.name}<input required maxLength={160} /></label>
          <div className={styles.row2}>
            <label>{f.region}<input maxLength={80} /></label>
            <label>{f.stage}<select>{Object.entries(t.stages).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            <label>{f.owner}<input maxLength={120} /></label>
            <label>{f.target}<input inputMode="numeric" /></label>
            <label>{f.start}<input type="date" /></label>
            <label>{f.end}<input type="date" /></label>
          </div>
          <label>{f.summary}<textarea rows={3} maxLength={500} /></label>
        </>
      ) : kind === "followup" ? (
        <>
          <label>{f.titleFu}<input required maxLength={200} /></label>
          <div className={styles.row2}>
            <label>{f.assignee}<input maxLength={120} /></label>
            <label>{f.dueDate}<input type="date" /></label>
            <label>{f.priority}<select>{(["low", "normal", "high", "urgent"] as const).map((k) => <option key={k} value={k}>{t.fu[k]}</option>)}</select></label>
          </div>
        </>
      ) : (
        <>
          <label>{f.titleFu}<input required maxLength={200} /></label>
          <label>{f.updateBody}<textarea rows={4} maxLength={1500} /></label>
        </>
      )}
      <div className={styles.acts2}>
        <button type="submit" className={`${styles.btn}`}>{f.saveDraft}</button>
        {kind === "project" && <button type="submit" className={`${styles.btn} ${styles.btnPrimary}`}>{f.publish}</button>}
        <button type="button" className={styles.btn} onClick={onClose}>{f.cancel}</button>
      </div>
      {msg && <p role="status" className={styles.saved}>{t.previewOnly}</p>}
    </form>
  );
}

function Kpis({ t, counts }: { t: P; counts: Record<ProjectStatus | "total", number> }) {
  const items = [
    { k: "total", Icon: FolderKanban, tone: "green", label: t.kpi.total }, { k: "active", Icon: PlayCircle, tone: "green", label: t.kpi.active },
    { k: "planning", Icon: Clock3, tone: "gold", label: t.kpi.planning }, { k: "completed", Icon: CheckCircle2, tone: "green", label: t.kpi.completed }, { k: "onhold", Icon: CirclePause, tone: "red", label: t.kpi.onhold },
  ] as const;
  return <ul className={styles.kpis} data-n="5" aria-label={t.projects}>{items.map(({ k, Icon, tone, label }) => <li key={k}><div className={styles.kpi}><Icon className={styles[`tone-${tone}`]} aria-hidden="true" /><strong>{counts[k]}</strong><span>{label}</span></div></li>)}</ul>;
}

export function ProjectsAdmin({ lang, tab }: { lang: Locale; tab: Tab }) {
  const t = previewText(lang);
  const router = useRouter();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [region, setRegion] = useState("");
  const [modal, setModal] = useState<null | "project" | "followup">(null);
  const base = `/${lang}/staff/projects`;
  const counts = useMemo(() => {
    const c = { total: DEMO_PROJECTS.length, active: 0, planning: 0, completed: 0, onhold: 0 } as Record<ProjectStatus | "total", number>;
    DEMO_PROJECTS.forEach((p) => { c[p.status]++; });
    return c;
  }, []);
  const target = DEMO_PROJECTS.reduce((a, p) => a + p.target, 0), received = DEMO_PROJECTS.reduce((a, p) => a + p.received, 0);
  const pct = target ? Math.round((received / target) * 100) : 0;
  const regions = [...new Set(DEMO_PROJECTS.map((p) => p.region))].sort();
  const shown = DEMO_PROJECTS.filter((p) => (!status || p.status === status) && (!region || p.region === region) && (!q.trim() || p.name.toLowerCase().includes(q.trim().toLowerCase())));
  const slices = (Object.keys(STATUS_COLOR) as ProjectStatus[]).map((k) => ({ key: k, value: counts[k], color: STATUS_COLOR[k] }));
  const legend = slices.map((s) => ({ ...s, label: t.status[s.key as ProjectStatus], pct: counts.total ? Math.round((s.value / counts.total) * 100) : 0 }));

  const projectCols: Col<Proj>[] = [
    { key: "name", label: t.cols.name, render: (p) => <Link href={`${base}/${p.id}`} style={{ fontWeight: 700, color: "inherit" }}>{p.name}</Link> },
    { key: "region", label: t.cols.region, render: (p) => p.region },
    { key: "stage", label: t.cols.stage, render: (p) => <Badge tone={stageTone(p.stage)}>{t.stages[p.stage]}</Badge> },
    { key: "progress", label: t.cols.progress, render: (p) => <ProgressBar value={p.progress} label={t.cols.progress} /> },
    { key: "funding", label: t.cols.funding, render: (p) => `${tzs(p.received)} / ${p.target.toLocaleString("en-US")}` },
    { key: "next", label: t.cols.next, render: (p) => (p.next ? fmtDate(lang, p.next) : "-") },
  ];
  const actions = (p: Proj) => (
    <span className={styles.acts}>
      <Link href={`${base}/${p.id}`} className={styles.icon} aria-label={`${t.view}: ${p.name}`}><Eye size={18} aria-hidden="true" /></Link>
      <button type="button" className={styles.icon} aria-label={`${t.edit}: ${p.name}`} onClick={() => setModal("project")}><Pencil size={18} aria-hidden="true" /></button>
      <MoreMenu label={t.more} items={[{ label: t.view, onClick: () => router.push(`${base}/${p.id}`) }, { label: t.edit, onClick: () => setModal("project") }]} />
    </span>
  );
  const list = (
    <section className={styles.card} aria-labelledby="pl-h">
      <div className={styles.cardHead}><h2 id="pl-h">{t.list}</h2></div>
      <div className={styles.filters}>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.search} aria-label={t.search} />
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label={t.allStatus}><option value="">{t.allStatus}</option>{Object.entries(t.status).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <select value={region} onChange={(e) => setRegion(e.target.value)} aria-label={t.allRegions}><option value="">{t.allRegions}</option>{regions.map((r) => <option key={r} value={r}>{r}</option>)}</select>
      </div>
      <DataList rows={shown} cols={projectCols} actions={actions} empty={t.none} caption={t.list} />
    </section>
  );

  const fu = DEMO_FOLLOWUPS;
  const fuTone = (s: string) => (s === "completed" ? "green" : s === "overdue" ? "red" : "gold") as "green" | "red" | "gold";
  const prTone = (s: string) => (s === "urgent" ? "red" : s === "high" ? "gold" : "gray") as "red" | "gold" | "gray";

  return (
    <div className={styles.wrap}>
      <div className={styles.head}>
        <h1>{t.detail.crumb} <Badge tone="gold">{t.badge}</Badge></h1>
        <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} aria-haspopup="dialog" onClick={() => setModal("project")}><Plus size={18} aria-hidden="true" />{t.add}</button>
      </div>
      <p className={styles.demo} role="note">{t.demo}</p>
      <nav className={styles.tabs} aria-label={t.detail.crumb}>
        {TABS.map((k) => <Link key={k} href={k === "overview" ? base : `${base}?tab=${k}`} className={styles.tab} aria-current={tab === k ? "page" : undefined}>{t.tabs[k]}</Link>)}
      </nav>

      {tab === "overview" && (
        <>
          <Kpis t={t} counts={counts} />
          <div className={styles.two}>
            <section className={styles.card} aria-labelledby="fo-h">
              <h2 id="fo-h">{t.funding}</h2>
              <div className={styles.money}><div><strong>{tzs(target)}</strong><small>{t.target}</small></div><div><strong>{tzs(received)}</strong><small>{t.received}</small></div></div>
              <div className={styles.bar}><span className={styles.track}><span className={styles.fill} style={{ width: `${pct}%` }} /></span><b>{pct}%</b></div>
            </section>
            <section className={styles.card} aria-labelledby="bs-h">
              <h2 id="bs-h">{t.byStatus}</h2>
              <div className={styles.donutBox}><Donut slices={slices} total={counts.total} label={t.projects} /><DonutLegend items={legend} /></div>
            </section>
          </div>
        </>
      )}
      {(tab === "overview" || tab === "all") && list}

      {tab === "proposals" && (
        <section className={styles.card} aria-labelledby="pp-h"><h2 id="pp-h">{t.tabs.proposals}</h2>
          <DataList rows={[...DEMO_PROPOSALS]} caption={t.tabs.proposals} empty={t.none} cols={[
            { key: "title", label: t.prop.title, render: (r) => <b>{r.title}</b> }, { key: "applicant", label: t.prop.applicant, render: (r) => r.applicant },
            { key: "submitted", label: t.prop.submitted, render: (r) => fmtDate(lang, r.submitted) }, { key: "stage", label: t.prop.stage, render: (r) => <Badge tone={stageTone(r.stage as Proj["stage"])}>{t.stages[r.stage as Proj["stage"]]}</Badge> },
            { key: "assignee", label: t.prop.assignee, render: (r) => r.assignee }, { key: "updated", label: t.prop.updated, render: (r) => fmtDate(lang, r.updated) }, { key: "next", label: t.prop.next, render: (r) => r.next },
          ]} actions={(r) => <span className={styles.acts}><button type="button" className={styles.icon} aria-label={`${t.view}: ${r.title}`} onClick={() => setModal("project")}><Eye size={18} aria-hidden="true" /></button><button type="button" className={styles.icon} aria-label={`${t.edit}: ${r.title}`} onClick={() => setModal("project")}><Pencil size={18} aria-hidden="true" /></button></span>} />
        </section>
      )}

      {tab === "followups" && (
        <section className={styles.card} aria-labelledby="fu-h">
          <div className={styles.cardHead}><h2 id="fu-h">{t.tabs.followups}</h2><button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => setModal("followup")}><Plus size={18} aria-hidden="true" />{t.detail.addFollowup}</button></div>
          <DataList rows={[...fu]} caption={t.tabs.followups} empty={t.none} cols={[
            { key: "title", label: t.fu.title, render: (r) => <b>{r.title}</b> }, { key: "project", label: t.fu.project, render: (r) => r.project }, { key: "assignee", label: t.fu.assignee, render: (r) => r.assignee },
            { key: "due", label: t.fu.due, render: (r) => fmtDate(lang, r.due) }, { key: "priority", label: t.fu.priority, render: (r) => <Badge tone={prTone(r.priority)}>{t.fu[r.priority]}</Badge> },
            { key: "status", label: t.fu.status, render: (r) => <Badge tone={fuTone(r.status)}>{t.fu[r.status]}</Badge> },
          ]} actions={(r) => <button type="button" className={styles.icon} aria-label={`${t.view}: ${r.title}`} onClick={() => setModal("followup")}><Eye size={18} aria-hidden="true" /></button>} />
        </section>
      )}

      {tab === "documents" && (
        <section className={styles.card} aria-labelledby="dc-h">
          <div className={styles.cardHead}><h2 id="dc-h">{t.tabs.documents}</h2><button type="button" className={styles.btn} onClick={() => setModal("project")}><Upload size={18} aria-hidden="true" />{t.doc.upload}</button></div>
          <DataList rows={[...DEMO_DOCUMENTS]} caption={t.tabs.documents} empty={t.none} cols={[
            { key: "name", label: t.doc.name, render: (r) => <b>{r.name}</b> }, { key: "project", label: t.doc.project, render: (r) => r.project },
            { key: "type", label: t.doc.type, render: (r) => <Badge tone="gray">{t.doc.types[r.type]}</Badge> }, { key: "by", label: t.doc.by, render: (r) => r.by }, { key: "date", label: t.doc.date, render: (r) => fmtDate(lang, r.date) },
          ]} actions={(r) => <button type="button" className={styles.icon} aria-label={`${t.view}: ${r.name}`} onClick={() => setModal("project")}><Eye size={18} aria-hidden="true" /></button>} />
        </section>
      )}

      <AdminModal open={modal !== null} title={modal === "followup" ? t.form.add : t.form.title} closeLabel={t.form.cancel} onClose={() => setModal(null)}>
        {modal && <ProjectForm t={t} kind={modal} onClose={() => setModal(null)} />}
      </AdminModal>
    </div>
  );
}
