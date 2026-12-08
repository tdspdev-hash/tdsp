"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { FileCheck, Search } from "lucide-react";
import { formatDay, type JobsDict } from "@/components/jobs/JobCard";
import own from "./Jobs.module.css";
import rq from "@/components/member/requests/Requests.module.css";
import { APPLICATION_STATUSES, type ApplicationStatus, type JobApplication } from "@/lib/jobs/config";

/** Maombi Yangu: demonstration applications with search, status filter, date sort and an expandable detail. Nothing was sent anywhere. */
export function ApplicationsView({ lang, dict, rows, base }: { lang: string; dict: JobsDict; rows: JobApplication[]; base: string }) {
  const p = dict.appsPage;
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<ApplicationStatus | "all">("all");
  const [sort, setSort] = useState<"newest" | "oldest">("newest");
  const [open, setOpen] = useState<string | null>(null);
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return rows
      .filter((r) => (status === "all" || r.status === status) && (!t || `${r.job.title} ${r.job.employer}`.toLowerCase().includes(t)))
      .sort((a, b) => (sort === "newest" ? b.appliedAt.localeCompare(a.appliedAt) : a.appliedAt.localeCompare(b.appliedAt)));
  }, [rows, q, status, sort]);
  const count = (s: ApplicationStatus) => rows.filter((r) => r.status === s).length;

  return (
    <div className={rq.page}>
      <div className={rq.titleBlock}><h1>{p.title}</h1><p>{p.text}</p></div>
      <p className={rq.note} role="note">{p.demo}</p>
      <section className={rq.stats} aria-label={p.total}>
        <div className={`${rq.stat} ${rq.stat_total}`} data-testid="apps-total"><span className={rq.statIcon}><FileCheck size={28} aria-hidden="true" /></span><div><span>{p.total}</span><strong>{rows.length}</strong></div></div>
        {APPLICATION_STATUSES.map((s) => <div key={s} className={rq.stat} data-testid={`apps-${s}`}><span className={rq.statIcon}><FileCheck size={28} aria-hidden="true" /></span><div><span>{p.statuses[s]}</span><strong>{count(s)}</strong></div></div>)}
      </section>
      <div className={rq.filters}>
        <label className={rq.search}><Search size={20} aria-hidden="true" /><span className={rq.srOnly}>{p.search}</span><input type="search" value={q} placeholder={p.search} onChange={(e) => setQ(e.target.value)} /></label>
        <label>{p.statusLabel}<select value={status} onChange={(e) => setStatus(e.target.value as ApplicationStatus | "all")}><option value="all">{p.all}</option>{APPLICATION_STATUSES.map((s) => <option key={s} value={s}>{p.statuses[s]}</option>)}</select></label>
        <label>{p.sort}<select value={sort} onChange={(e) => setSort(e.target.value as "newest" | "oldest")}><option value="newest">{p.newest}</option><option value="oldest">{p.oldest}</option></select></label>
      </div>
      {shown.length === 0 ? (
        <div className={rq.empty} role="status"><FileCheck size={36} aria-hidden="true" /><strong>{rows.length ? p.empty : p.emptyTitle}</strong></div>
      ) : (
        <ul className={own.list}>
          {shown.map((r) => (
            <li key={r.id} className={own.row} data-status={r.status}>
              <div>
                <h2><Link href={`${base}/${r.job.id}`}>{r.job.title}</Link></h2>
                <p>{r.job.employer} · {r.job.region}</p>
                <p>{p.applied}: <time dateTime={r.appliedAt}>{formatDay(lang, r.appliedAt)}</time> · {p.updated}: <time dateTime={r.updatedAt}>{formatDay(lang, r.updatedAt)}</time></p>
                <p><strong>{p.statuses[r.status]}</strong></p>
                {open === r.id && <p role="note">{p.note[r.status]}</p>}
              </div>
              <button type="button" className={rq.btnOutline} aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? null : r.id)}>{open === r.id ? p.hide : p.details}<span className={rq.srOnly}>: {r.job.title}</span></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
