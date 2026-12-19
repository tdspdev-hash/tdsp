"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, CalendarCheck, CalendarClock, CalendarDays, Check, ChevronRight, Circle, MapPin, Pencil, Plus, Route, UserRound, UsersRound, Workflow } from "lucide-react";
import { AdminModal } from "@/components/staff/Modal";
import type { Locale } from "@/lib/i18n/config";
import { DEMO_FOLLOWUPS, DEMO_HISTORY, DEMO_MILESTONES, DEMO_PROJECTS, DEMO_DOCUMENTS, fmtDate, previewText, tzs } from "@/lib/staff/preview";
import { DataList } from "./DataList";
import { ProjectForm } from "./ProjectsAdmin";
import styles from "./Preview.module.css";
import { Badge, ProgressBar, STATUS_TONE } from "./Visuals";

type Tab = "overview" | "progress" | "activities" | "funding" | "documents" | "history";
const TABS: Tab[] = ["overview", "progress", "activities", "funding", "documents", "history"];

export function ProjectDetail({ lang, id }: { lang: Locale; id: string }) {
  const t = previewText(lang), d = t.detail;
  const [tab, setTab] = useState<Tab>("overview");
  const [modal, setModal] = useState<null | "project" | "followup" | "update">(null);
  const base = `/${lang}/staff/projects`;
  const p = DEMO_PROJECTS.find((x) => x.id === id);
  if (!p) return <div className={styles.wrap}><p className={styles.empty}>{d.notFound}</p><Link className={styles.btn} href={base}><ArrowLeft size={18} aria-hidden="true" />{d.back}</Link></div>;
  const remaining = Math.max(p.target - p.received, 0), pct = p.target ? Math.round((p.received / p.target) * 100) : 0;
  const fups = DEMO_FOLLOWUPS.filter((f) => f.project === p.name);
  return (
    <div className={styles.wrap}>
      <nav className={styles.crumb} aria-label="Breadcrumb">
        <Link href={base} aria-label={d.back}><ArrowLeft size={18} aria-hidden="true" /></Link>
        <Link href={base}>{d.crumb}</Link><ChevronRight size={14} aria-hidden="true" /><span aria-current="page"><b>{p.name}</b></span>
      </nav>
      <p className={styles.demo} role="note">{t.demo}</p>
      <div className={styles.titleRow}>
        <div><h1>{p.name}</h1><Badge tone={STATUS_TONE[p.status]}>{t.status[p.status]}</Badge> <Badge tone="gold">{t.badge}</Badge><p>{p.description}</p></div>
        <div className={styles.titleActions}>
          <button type="button" className={styles.btn} onClick={() => setModal("project")}><Pencil size={17} aria-hidden="true" />{d.edit}</button>
          <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => setModal("update")}><Plus size={17} aria-hidden="true" />{d.addUpdate}</button>
          <button type="button" className={styles.btn} onClick={() => setModal("followup")}><Plus size={17} aria-hidden="true" />{d.addFollowup}</button>
        </div>
      </div>
      <div className={styles.tabs} role="tablist" aria-label={p.name}>
        {TABS.map((k) => <button key={k} type="button" role="tab" id={`pt-${k}`} aria-selected={tab === k} aria-controls="pt-panel" className={styles.tab} onClick={() => setTab(k)}>{d.tabs[k]}</button>)}
      </div>
      <div id="pt-panel" role="tabpanel" aria-labelledby={`pt-${tab}`} className={styles.wrap}>
        {tab === "overview" && (
          <>
            <section className={styles.card} aria-labelledby="pi-h">
              <h2 id="pi-h">{d.info}</h2>
              <div className={styles.infoGrid}>
                <dl className={styles.facts}>
                  <div><UserRound aria-hidden="true" /><span><dt>{d.ref}</dt><dd>{p.ref}</dd></span></div>
                  <div><CalendarDays aria-hidden="true" /><span><dt>{d.start}</dt><dd>{fmtDate(lang, p.start)}</dd></span></div>
                  <div><UsersRound aria-hidden="true" /><span><dt>{d.owner}</dt><dd>{p.owner}</dd></span></div>
                  <div><CalendarCheck aria-hidden="true" /><span><dt>{d.end}</dt><dd>{fmtDate(lang, p.end)}</dd></span></div>
                  <div><MapPin aria-hidden="true" /><span><dt>{d.location}</dt><dd>{p.region}</dd></span></div>
                  <div><Workflow aria-hidden="true" /><span><dt>{d.status}</dt><dd>{t.status[p.status]}</dd></span></div>
                  <div><Route aria-hidden="true" /><span><dt>{d.stage}</dt><dd>{t.stages[p.stage]}</dd></span></div>
                  <div><Check aria-hidden="true" /><span><dt>{d.progress}</dt><dd><ProgressBar value={p.progress} label={d.progress} /></dd></span></div>
                </dl>
                {p.id === "demo-poultry" && <Image src="/pm-poultry.jpg" alt={d.image} width={640} height={360} className={styles.photo} />}
              </div>
            </section>
            <div className={styles.two}>
              <FundingCard p={p} t={t} remaining={remaining} pct={pct} lang={lang} />
              <NextFollowup p={p} t={t} lang={lang} />
            </div>
          </>
        )}
        {tab === "progress" && (
          <section className={styles.card} aria-labelledby="ms-h"><h2 id="ms-h">{d.milestones}</h2>
            <ul className={styles.line}>{DEMO_MILESTONES.map((m) => (
              <li key={m.id}><span className={styles.dot} data-open={!m.done}>{m.done ? <Check size={16} aria-hidden="true" /> : <Circle size={14} aria-hidden="true" />}</span>
                <span><strong>{m.title}</strong><small>{d.due}: {fmtDate(lang, m.due)} · {m.done ? d.done : d.open}{m.note ? ` · ${d.evidence}: ${m.note}` : ""}</small></span></li>
            ))}</ul>
          </section>
        )}
        {tab === "activities" && (
          <section className={styles.card} aria-labelledby="ac-h"><div className={styles.cardHead}><h2 id="ac-h">{t.tabs.followups}</h2><button type="button" className={styles.btn} onClick={() => setModal("followup")}><Plus size={17} aria-hidden="true" />{d.addFollowup}</button></div>
            <DataList rows={[...(fups.length ? fups : DEMO_FOLLOWUPS.slice(0, 2))]} caption={t.tabs.followups} empty={t.none} cols={[
              { key: "title", label: t.fu.title, render: (r) => <b>{r.title}</b> }, { key: "assignee", label: t.fu.assignee, render: (r) => r.assignee }, { key: "due", label: t.fu.due, render: (r) => fmtDate(lang, r.due) },
              { key: "status", label: t.fu.status, render: (r) => <Badge tone={r.status === "completed" ? "green" : r.status === "overdue" ? "red" : "gold"}>{t.fu[r.status]}</Badge> },
            ]} />
          </section>
        )}
        {tab === "funding" && <FundingCard p={p} t={t} remaining={remaining} pct={pct} lang={lang} />}
        {tab === "documents" && (
          <section className={styles.card} aria-labelledby="dd-h"><h2 id="dd-h">{t.tabs.documents}</h2>
            <DataList rows={DEMO_DOCUMENTS.filter((x) => x.project === p.name).map((x) => ({ ...x }))} caption={t.tabs.documents} empty={t.none} cols={[
              { key: "name", label: t.doc.name, render: (r) => <b>{r.name}</b> }, { key: "type", label: t.doc.type, render: (r) => <Badge tone="gray">{t.doc.types[r.type]}</Badge> }, { key: "by", label: t.doc.by, render: (r) => r.by }, { key: "date", label: t.doc.date, render: (r) => fmtDate(lang, r.date) },
            ]} />
          </section>
        )}
        {tab === "history" && (
          <section className={styles.card} aria-labelledby="hh-h"><h2 id="hh-h">{d.history}</h2>
            <ul className={styles.line}>{DEMO_HISTORY.map((h) => <li key={h.id}><span className={styles.dot}><CalendarClock size={15} aria-hidden="true" /></span><span><strong>{h.what}</strong><small>{fmtDate(lang, h.when)} · {h.who}</small></span></li>)}</ul>
          </section>
        )}
      </div>
      <AdminModal open={modal !== null} title={modal === "followup" ? t.form.add : modal === "update" ? t.form.update : t.form.title} closeLabel={t.form.cancel} onClose={() => setModal(null)}>
        {modal && <ProjectForm t={t} kind={modal} onClose={() => setModal(null)} />}
      </AdminModal>
    </div>
  );
}

function FundingCard({ p, t, remaining, pct, lang }: { p: (typeof DEMO_PROJECTS)[number]; t: ReturnType<typeof previewText>; remaining: number; pct: number; lang: Locale }) {
  const d = t.detail;
  return (
    <section className={styles.card} aria-labelledby="fs-h">
      <h2 id="fs-h">{d.fundingSummary}</h2>
      <p style={{ margin: "0 0 8px" }}>{tzs(p.received)} / {tzs(p.target)}</p>
      <div className={styles.bar}><span className={styles.track}><span className={styles.fill} style={{ width: `${pct}%` }} /></span><b>{pct}%</b></div>
      <div className={styles.mini}>
        <div><small>{t.funding && t.target}</small><strong>{tzs(p.target)}</strong></div><div><small>{d.collected}</small><strong>{tzs(p.received)}</strong></div>
        <div><small>{d.remaining}</small><strong>{tzs(remaining)}</strong></div><div><small>{d.deadline}</small><strong>{fmtDate(lang, p.deadline)}</strong></div>
      </div>
    </section>
  );
}

function NextFollowup({ p, t, lang }: { p: (typeof DEMO_PROJECTS)[number]; t: ReturnType<typeof previewText>; lang: Locale }) {
  const d = t.detail;
  return (
    <section className={styles.card} aria-labelledby="nf-h">
      <div className={styles.cardHead}><h2 id="nf-h">{d.nextFollowup}</h2>{p.next && <Badge tone="gold">{t.fu.pending}</Badge>}</div>
      {p.next ? (
        <>
          <p style={{ margin: "0 0 4px", fontWeight: 700 }}><CalendarClock size={16} aria-hidden="true" style={{ verticalAlign: "-3px", marginRight: 6, color: "#087b3e" }} />{fmtDate(lang, p.next)}</p>
          <p style={{ margin: "0 0 10px" }}>{p.followup}</p>
          <p style={{ margin: 0, color: "var(--color-muted)" }}><UserRound size={16} aria-hidden="true" style={{ verticalAlign: "-3px", marginRight: 6 }} />{d.assigned}: {p.assignee}</p>
        </>
      ) : <p className={styles.empty}>{t.none}</p>}
    </section>
  );
}
