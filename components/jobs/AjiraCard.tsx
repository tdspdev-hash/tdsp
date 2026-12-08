import Link from "next/link";
import { ArrowRight, Bookmark, BookmarkCheck, Briefcase, CalendarClock, CalendarDays, MapPin } from "lucide-react";
import { isNew, type Vacancy } from "@/lib/jobs/config";
import { formatDay, type JobsDict } from "./JobCard";
import { CATEGORY_ICONS } from "./jobIcons";
import styles from "./Ajira.module.css";

/** Job row/card in the Ajira design: logo tile, title and employer, place and type, dates, gold details button, bookmark. */
export function AjiraCard({ lang, dict, job, href, today, saved, onSave }: { lang: string; dict: JobsDict; job: Vacancy; href: string; today: string; saved: boolean; onSave: () => void }) {
  const Icon = CATEGORY_ICONS[job.category];
  const l = dict.list;
  const badge = job.type === "internship" ? { text: l.internBadge, cls: styles.badgeBlue } : isNew(job, today) ? { text: l.newBadge, cls: styles.badgeGreen } : null;
  return (
    <li className={styles.card}>
      <span className={styles.logo} aria-hidden="true"><Icon size={34} /></span>
      <div className={styles.main}>
        <h3><Link href={href}>{job.title}</Link></h3>
        <p className={styles.employer}>{job.employer}</p>
        <p className={styles.where}><span><MapPin size={16} aria-hidden="true" />{job.region}</span><span><Briefcase size={16} aria-hidden="true" />{dict.types[job.type]}</span></p>
      </div>
      {badge && <span className={`${styles.badge} ${badge.cls}`}>{badge.text}</span>}
      <p className={styles.dates}>
        <span><CalendarDays size={16} aria-hidden="true" />{l.postedOn}: <time dateTime={job.postedAt}>{formatDay(lang, job.postedAt)}</time></span>
        <span><CalendarClock size={16} aria-hidden="true" />{l.deadlineOn}: <time dateTime={job.deadline}>{formatDay(lang, job.deadline)}</time></span>
      </p>
      <div className={styles.cardActions}>
        <Link href={href} className={styles.detailsBtn}>{dict.view}<ArrowRight size={18} aria-hidden="true" /><span className={styles.srOnly}> {job.title}</span></Link>
        <button type="button" className={styles.saveBtn} aria-pressed={saved} aria-label={`${saved ? dict.saved : dict.save}: ${job.title}`} onClick={onSave}>
          {saved ? <BookmarkCheck size={22} aria-hidden="true" /> : <Bookmark size={22} aria-hidden="true" />}
        </button>
      </div>
    </li>
  );
}
