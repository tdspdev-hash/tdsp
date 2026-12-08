import Link from "next/link";
import { Briefcase, ChevronRight, Globe, MapPin, Phone, Tag } from "lucide-react";
import { getEmployer } from "@/lib/data/jobs";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { jobsPath } from "@/lib/navigation";
import { notFound } from "next/navigation";
import { Breadcrumb } from "../Breadcrumb";
import { CATEGORY_ICONS } from "./jobIcons";
import styles from "./JobDetail.module.css";

/** Public employer profile (/sw/waajiri/<slug>, /en/employers/<slug>). Demo employers only; unknown slugs are a 404. */
export function EmployerProfile({ lang, slug }: { lang: Locale; slug: string }) {
  const dict = getDictionary(lang);
  const found = getEmployer(lang, slug);
  if (!found) notFound();
  const { employer: e, vacancies } = found;
  const d = dict.jobsPage;
  const p = d.employerPage;
  const Icon = CATEGORY_ICONS[e.icon];
  return (
    <div className={styles.page}>
      <div className={styles.band}>
        <div className="containerWide">
          <Breadcrumb label={d.crumbLabel} items={[{ label: dict.nav.welcome, href: `/${lang}` }, { label: d.title, href: jobsPath(lang) }, { label: p.crumb }]} />
          <h1>{p.crumb}</h1>
        </div>
      </div>
      <div className={`containerWide ${styles.grid}`}>
        <article className={styles.main}>
          <header className={styles.head}>
            <span className={styles.logo} aria-hidden="true"><Icon size={52} /></span>
            <div className={styles.titleBox}>
              <h2>{e.name}</h2>
              <p className={styles.meta}>
                <span><Tag size={16} aria-hidden="true" />{p.industry}: {e.industry}</span>
                <span><MapPin size={16} aria-hidden="true" />{p.location}: {e.location}</span>
              </p>
            </div>
          </header>
          <section className={styles.block}><h2>{d.more.employer}</h2><p>{e.description}</p></section>
          <section className={styles.block}>
            <h2>{p.contact}</h2>
            <p><Globe size={16} aria-hidden="true" /> {p.website}: {e.website ?? p.notProvided}</p>
            <p><Phone size={16} aria-hidden="true" /> {p.contact}: {e.contact ?? p.notProvided}</p>
            <p className={styles.notice}>{p.demoNote}</p>
          </section>
        </article>
        <aside className={styles.side}>
          <section className={styles.card} aria-labelledby="emp-jobs">
            <h2 id="emp-jobs"><Briefcase size={22} aria-hidden="true" />{p.vacancies}</h2>
            {vacancies.length === 0 ? <p>{p.none}</p> : (
              <ul className={styles.related}>
                {vacancies.map((v) => {
                  const VI = CATEGORY_ICONS[v.category];
                  return <li key={v.id}><Link href={`${jobsPath(lang)}/${v.id}`}><span className={styles.logoSm} aria-hidden="true"><VI size={26} /></span><span><strong>{v.title}</strong><small>{v.employer}</small><small><MapPin size={13} aria-hidden="true" />{v.region}</small></span><ChevronRight size={18} aria-hidden="true" /></Link></li>;
                })}
              </ul>
            )}
          </section>
          <Link href={jobsPath(lang)} className={styles.back}>← {p.back}</Link>
        </aside>
      </div>
    </div>
  );
}
