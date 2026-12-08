import Image from "next/image";
import { Briefcase, Check, MapPin, Search } from "lucide-react";
import type { FormEvent } from "react";
import { JOB_TYPES, type JobType } from "@/lib/jobs/config";
import type { JobsDict } from "./JobCard";
import styles from "./Ajira.module.css";

type Props = { dict: JobsDict; regions: string[]; query: string; region: string; type: JobType | "all"; onQuery: (v: string) => void; onRegion: (v: string) => void; onType: (v: JobType | "all") => void; onSearch: () => void };

/** Hero + search card. The photo is a crop of the approved mockup (a placeholder for approved photography). */
export function AjiraHero({ dict, regions, query, region, type, onQuery, onRegion, onType, onSearch }: Props) {
  const h = dict.hero;
  const s = dict.searchBar;
  const submit = (e: FormEvent) => { e.preventDefault(); onSearch(); };
  return (
    <section className={styles.hero} aria-labelledby="aj-title">
      <Image src="/aj-hero-desktop.jpg" alt="" fill priority sizes="(min-width: 900px) 55vw, 0px" className={styles.photoD} />
      <Image src="/aj-hero-mobile.jpg" alt="" fill priority sizes="(max-width: 899px) 60vw, 0px" className={styles.photoM} />
      <div className={`containerWide ${styles.heroInner}`}>
        <p className={styles.eyebrow}>{h.eyebrow}</p>
        <h1 id="aj-title">{h.title}</h1>
        <p className={styles.heroText}>{h.text}</p>
        <ul className={styles.points}>
          {[h.points.a, h.points.b, h.points.c].map((t) => <li key={t}><Check size={16} strokeWidth={3} aria-hidden="true" />{t}</li>)}
        </ul>
      </div>
      <form className={`containerWide ${styles.search}`} role="search" aria-label={s.button} onSubmit={submit}>
        <label className={styles.field}>
          <span className={styles.srOnly}>{dict.searchLabel}</span>
          <Search size={20} aria-hidden="true" />
          <input type="search" value={query} placeholder={s.placeholder} onChange={(e) => onQuery(e.target.value)} />
        </label>
        <label className={styles.field}>
          <span className={styles.srOnly}>{dict.regionLabel}</span>
          <MapPin size={20} aria-hidden="true" />
          <select value={region} onChange={(e) => onRegion(e.target.value)}>
            <option value="all">{s.region}</option>
            {regions.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </label>
        <label className={styles.field}>
          <span className={styles.srOnly}>{dict.typeLabel}</span>
          <Briefcase size={20} aria-hidden="true" />
          <select value={type} onChange={(e) => onType(e.target.value as JobType | "all")}>
            <option value="all">{s.type}</option>
            {JOB_TYPES.map((t) => <option key={t} value={t}>{dict.types[t]}</option>)}
          </select>
        </label>
        <button type="submit" className={styles.searchBtn}><Search size={20} aria-hidden="true" />{s.button}</button>
      </form>
    </section>
  );
}
