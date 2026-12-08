import Link from "next/link";
import type { ReactNode } from "react";
import { Briefcase, Building2, CalendarClock, CalendarDays, Check, ChevronRight, GraduationCap, MapPin, Settings, ShieldAlert, Users } from "lucide-react";
import { isNew, type Vacancy } from "@/lib/jobs/config";
import { DetailActions } from "./DetailActions";
import { DemoApply } from "./DemoApply";
import { formatDay, type JobsDict } from "./JobCard";
import { CATEGORY_ICONS } from "./jobIcons";
import styles from "./JobDetail.module.css";

type Props = { lang: string; dict: JobsDict; job: Vacancy; backHref: string; today: string; related?: Vacancy[]; hrefFor?: (id: string) => string; employerHref?: string; crumb?: ReactNode };

/** Maelezo ya Kazi, shared by the public and member detail pages. `crumb` set = public layout with the green title band. Never shows an unverified apply link. */
export function JobDetail({ lang, dict, job, backHref, today, related = [], hrefFor, employerHref, crumb }: Props) {
  const d = dict.detail;
  const m = dict.more;
  const Icon = CATEGORY_ICONS[job.category];
  const fresh = isNew(job, today);
  const Title = crumb ? "h2" : "h1";
  return (
    <div className={styles.page}>
      {crumb && (
        <div className={styles.band}>
          <div className="containerWide">{crumb}<h1>{m.pageTitle}</h1></div>
        </div>
      )}
      <div className={`${crumb ? "containerWide" : ""} ${styles.grid}`}>
        <article className={styles.main}>
          <header className={styles.head}>
            <span className={styles.logo} aria-hidden="true"><Icon size={52} /></span>
            <div className={styles.titleBox}>
              <div className={styles.titleRow}>
                <Title>{job.title}</Title>
                {fresh && <span className={styles.new}>{dict.list.newBadge}</span>}
              </div>
              <p className={styles.employer}><Building2 size={18} aria-hidden="true" />{job.employer}</p>
              <p className={styles.meta}>
                <span><MapPin size={16} aria-hidden="true" />{job.region}</span>
                <span><Briefcase size={16} aria-hidden="true" />{dict.types[job.type]}</span>
                <span><CalendarDays size={16} aria-hidden="true" />{dict.list.postedOn}: <time dateTime={job.postedAt}>{formatDay(lang, job.postedAt)}</time></span>
                <span><CalendarClock size={16} aria-hidden="true" />{dict.deadline}: <strong className={styles.red}><time dateTime={job.deadline}>{formatDay(lang, job.deadline)}</time></strong></span>
              </p>
            </div>
            <DetailActions id={job.id} title={job.title} save={dict.save} saved={dict.saved} share={m.share} copied={m.copied} />
          </header>

          <dl className={styles.facts}>
            <div><Users size={30} aria-hidden="true" /><dt>{m.openings}</dt><dd>{job.openings}</dd></div>
            <div><Briefcase size={30} aria-hidden="true" /><dt>{dict.typeLabel}</dt><dd>{dict.types[job.type]}</dd></div>
            <div><MapPin size={30} aria-hidden="true" /><dt>{dict.regionLabel}</dt><dd>{job.region}</dd></div>
            <div><CalendarClock size={30} aria-hidden="true" /><dt>{dict.deadline}</dt><dd className={styles.red}>{formatDay(lang, job.deadline)}</dd></div>
          </dl>

          <section className={styles.block}><h2>{m.pageTitle}</h2><p>{job.summary}</p></section>
          <div className={styles.two}>
            <section className={styles.block}><h2>{d.duties}</h2><ul className={styles.checks}>{job.duties.map((x) => <li key={x}><Check size={16} strokeWidth={3} aria-hidden="true" />{x}</li>)}</ul></section>
            <section className={styles.block}><h2>{d.requirements}</h2><ul className={styles.checks}>{job.requirements.map((x) => <li key={x}><Check size={16} strokeWidth={3} aria-hidden="true" />{x}</li>)}</ul></section>
          </div>
          <div className={styles.strip}>
            <div><Settings size={30} aria-hidden="true" /><div><h2>{m.other}</h2><p>{dict.levels[job.level]}. {m.salary}: {job.salary ?? m.notDisclosed}.</p></div></div>
            <div><GraduationCap size={30} aria-hidden="true" /><div><h2>{m.keySkills}</h2><ul className={styles.chips}>{job.skills.map((x) => <li key={x}>{x}</li>)}</ul></div></div>
          </div>
        </article>

        <aside className={styles.side}>
          <section className={styles.card} aria-labelledby="jd-how">
            <h2 id="jd-how" className={styles.srOnly}>{d.how}</h2>
            {job.applyUrl ? <a href={job.applyUrl} className={styles.apply} rel="noopener noreferrer" target="_blank">{dict.apply}</a> : <DemoApply dict={dict} vacancy={job.title} trigger={m.applyDemo} className={styles.apply} />}
            <p className={styles.notice}>{job.instructions}</p>
          </section>
          <section className={styles.card} aria-labelledby="jd-emp">
            <h2 id="jd-emp"><Building2 size={22} aria-hidden="true" />{m.employer}</h2>
            <div className={styles.emp}><span className={styles.logoSm} aria-hidden="true"><Icon size={34} /></span><div><strong>{job.employer}</strong><p>{job.employerInfo}</p>{employerHref && <Link href={employerHref} className={styles.profileLink}>{dict.employerPage.viewProfile} →</Link>}</div></div>
          </section>
          {related.length > 0 && hrefFor && (
            <section className={styles.card} aria-labelledby="jd-rel">
              <h2 id="jd-rel"><Briefcase size={22} aria-hidden="true" />{m.related}</h2>
              <ul className={styles.related}>
                {related.map((r) => {
                  const RI = CATEGORY_ICONS[r.category];
                  return <li key={r.id}><Link href={hrefFor(r.id)}><span className={styles.logoSm} aria-hidden="true"><RI size={26} /></span><span><strong>{r.title}</strong><small>{r.employer}</small><small><MapPin size={13} aria-hidden="true" />{r.region}</small></span><ChevronRight size={18} aria-hidden="true" /></Link></li>;
                })}
              </ul>
            </section>
          )}
          <p className={styles.safety}><ShieldAlert size={20} aria-hidden="true" />{dict.safety}</p>
          <Link href={backHref} className={styles.back}>← {dict.back}</Link>
        </aside>
      </div>
    </div>
  );
}
