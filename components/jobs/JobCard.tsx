import Link from "next/link";
import type { ReactNode } from "react";
import { Briefcase, CalendarClock, MapPin } from "lucide-react";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import type { Vacancy } from "@/lib/jobs/config";
import styles from "./Jobs.module.css";

export type JobsDict = Dictionary["jobsPage"];
export const formatDay = (lang: string, iso: string) =>
  new Intl.DateTimeFormat(lang === "sw" ? "sw-TZ" : "en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

/** One vacancy card. Pure presentation, shared by the public list and the member list; `action` is an optional extra control (Save). */
export function JobCard({ lang, dict, job, href, action }: { lang: string; dict: JobsDict; job: Vacancy; href: string; action?: ReactNode }) {
  return (
    <li className={styles.card}>
      <div className={styles.cardTop}>
        <span className={styles.pill}>{dict.types[job.type]}</span>
        <span className={styles.cat}>{dict.categories[job.category]}</span>
      </div>
      <h2><Link href={href}>{job.title}</Link></h2>
      <p className={styles.meta}><Briefcase size={16} aria-hidden="true" />{job.employer}</p>
      <p className={styles.meta}><MapPin size={16} aria-hidden="true" />{job.region}</p>
      <p className={styles.meta}><CalendarClock size={16} aria-hidden="true" />{dict.deadline}: <time dateTime={job.deadline}>{formatDay(lang, job.deadline)}</time></p>
      <p className={styles.summary}>{job.summary}</p>
      <div className={styles.actions}>
        <Link href={href} className={styles.btnSolid}>{dict.view}<span className={styles.srOnly}> {job.title}</span></Link>
        {action}
      </div>
    </li>
  );
}
