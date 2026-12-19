import { getJobs } from "@/lib/data/jobs";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import type { Locale } from "@/lib/i18n/config";
import { jobsPath } from "@/lib/navigation";
import { AjiraBoard } from "./AjiraBoard";
import styles from "./Jobs.module.css";

/** Public Ajira list (/sw/ajira, /en/jobs). Demo vacancies come from the data-access boundary; without them an honest empty state shows. */
export async function JobsPublicContent({ lang }: { lang: Locale }) {
  const dict = getDictionary(lang);
  const d = dict.jobsPage;
  const state = await getJobs(lang);
  if (state.kind === "unavailable") {
    return <div className="containerWide" style={{ paddingBlock: "var(--space-6)" }}><h1>{d.title}</h1><div className={styles.empty} role="status"><strong>{d.unavailableTitle}</strong><p>{d.unavailable}</p></div></div>;
  }
  return <AjiraBoard lang={lang} dict={d} vacancies={state.vacancies} base={jobsPath(lang)} today={new Date().toISOString().slice(0, 10)} joinHref={`/${lang}/join`} />;
}
