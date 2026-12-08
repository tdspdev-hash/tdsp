"use client";

import Link from "next/link";
import { useState } from "react";
import { Bookmark, Briefcase } from "lucide-react";
import { AjiraCard } from "@/components/jobs/AjiraCard";
import ajira from "@/components/jobs/Ajira.module.css";
import type { JobsDict } from "@/components/jobs/JobCard";
import rq from "@/components/member/requests/Requests.module.css";
import type { Vacancy } from "@/lib/jobs/config";
import { useSavedJobs } from "@/lib/jobs/useSavedJobs";

/** Kazi Nilizohifadhi: the bookmarked demo vacancies (same shared store as every Ajira page). */
export function SavedJobsView({ lang, dict, vacancies, base, browseHref, today }: { lang: string; dict: JobsDict; vacancies: Vacancy[]; base: string; browseHref: string; today: string }) {
  const { saved, toggle } = useSavedJobs();
  const [note, setNote] = useState("");
  const rows = vacancies.filter((v) => saved.includes(v.id));
  const p = dict.savedPage;
  return (
    <div className={rq.page}>
      <div className={rq.titleBlock}><h1>{p.title}</h1><p>{p.text}</p></div>
      <section className={rq.stats} aria-label={p.count}>
        <div className={`${rq.stat} ${rq.stat_rejected}`} data-testid="saved-count"><span className={rq.statIcon}><Bookmark size={28} aria-hidden="true" /></span><div><span>{p.count}</span><strong>{rows.length}</strong></div></div>
      </section>
      <p role="status" className={rq.srOnly}>{note}</p>
      {rows.length === 0 ? (
        <div className={rq.empty} role="status"><Briefcase size={36} aria-hidden="true" /><strong>{p.emptyTitle}</strong><p>{p.empty}</p><Link href={browseHref} className={rq.btnOutline}>{p.browse}</Link></div>
      ) : (
        <ul className={ajira.list}>
          {rows.map((v) => <AjiraCard key={v.id} lang={lang} dict={dict} job={v} href={`${base}/${v.id}`} today={today} saved onSave={() => { toggle(v.id); setNote(p.removed); }} />)}
        </ul>
      )}
    </div>
  );
}
