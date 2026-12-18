import { JobsAdmin } from "@/components/staff/JobsAdmin";
import styles from "@/components/staff/Staff.module.css";
import { AdminErrorState, AdminPageHeader } from "@/components/staff/ui";
import { listJobVacancies } from "@/lib/data/staff";
import { staffMetadata, staffPage } from "@/lib/staff/page";

type Props = { params: Promise<{ lang: string }> };
export const generateMetadata = ({ params }: Props) => staffMetadata(params, "jobs");

/** Job vacancies: create, edit, publish, close and archive. Each action's permission (jobs.create, jobs.edit, jobs.publish, jobs.close) is enforced by the database. */
export default async function StaffJobs({ params }: Props) {
  const { lang, dict, s, p, header } = await staffPage(params, "jobs");
  const list = await listJobVacancies();
  return (
    <>
      <AdminPageHeader {...header} />
      {list.kind === "forbidden" ? <p className={styles.empty} role="alert">{p.jobs.noPermission}</p>
        : list.kind === "error" ? <AdminErrorState text={s.loadError} retry={s.retry} />
        : <JobsAdmin lang={lang} d={p.jobs} c={p.confirm} labels={p.table} rows={list.rows} jp={dict.jobsPage} />}
    </>
  );
}
