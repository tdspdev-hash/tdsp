import Link from "next/link";
import { AddProject } from "@/components/staff/AddProject";
import styles from "@/components/staff/Staff.module.css";
import { AdminErrorState, AdminNotice, AdminPageHeader } from "@/components/staff/ui";
import { canManageProjects, listFundingProjects, listManagedProjects } from "@/lib/data/staff";
import { staffMetadata, staffPage } from "@/lib/staff/page";
import { staffPath } from "@/lib/staff/config";

type Props = { params: Promise<{ lang: string }> };
export const generateMetadata = ({ params }: Props) => staffMetadata(params, "projects");

/**
 * Projects & Proposals. Stage, progress, follow-up and document management are not connected to the database yet, so this page
 * says so plainly and lists only the REAL projects already recorded for funding (read through the funding overview function).
 */
export default async function StaffProjects({ params }: Props) {
  const { lang, s, p, header } = await staffPage(params, "projects");
  const d = p.projectsReal;
  const [funding, canAdd] = await Promise.all([listFundingProjects(), canManageProjects()]);
  const projects = funding.kind === "forbidden" ? await listManagedProjects() : funding;
  const money = new Intl.NumberFormat(lang === "sw" ? "sw-TZ" : "en-GB");
  return (
    <>
      <AdminPageHeader {...header} />
      <AdminNotice title={d.notConnectedTitle} items={Object.values(d.notConnected)} />
      <section aria-labelledby="proj-list">
        {canAdd && <AddProject d={d.add} />}
        <h2 id="proj-list">{d.listTitle}</h2>
        {projects.kind === "forbidden" ? <p className={styles.empty} role="alert">{p.forbidden}</p>
          : projects.kind === "error" ? <AdminErrorState text={s.loadError} retry={s.retry} />
          : projects.rows.length === 0 ? <p className={styles.empty}>{d.empty}</p>
          : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead><tr><th scope="col">{d.cols.project}</th><th scope="col">{d.cols.status}</th><th scope="col">{d.cols.target}</th><th scope="col">{d.cols.verified}</th><th scope="col">{d.cols.progress}</th></tr></thead>
                <tbody>
                  {projects.rows.map((r) => (
                    <tr key={r.id}>
                      <th scope="row">{lang === "sw" ? r.titleSw : r.titleEn}{r.publication === "draft" && ` (${d.draft})`}</th>
                      <td>{d.states[r.state]}</td>
                      <td>{r.target === null ? d.notSet : `TSh ${money.format(r.target)}`}</td>
                      <td>{`TSh ${money.format(r.verified)}`}</td>
                      <td>{r.percent === null ? d.notSet : `${r.percent}%`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        <p><Link href={staffPath(lang, "funding")}>{d.openFunding}</Link></p>
      </section>
    </>
  );
}
