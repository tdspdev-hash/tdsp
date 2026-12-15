import { FundingAdmin } from "@/components/staff/FundingAdmin";
import styles from "@/components/staff/Staff.module.css";
import { AdminErrorState, AdminNotice, AdminPageHeader } from "@/components/staff/ui";
import { listFundUseData, listFundingPayments, listFundingProjects } from "@/lib/data/staff";
import { staffMetadata, staffPage } from "@/lib/staff/page";

type Props = { params: Promise<{ lang: string }> };
export const generateMetadata = ({ params }: Props) => staffMetadata(params, "funding");

/**
 * Funding Management (TDSP-CR-2026-001, Release 1): targets, deadlines and state of TDSP's own projects, money received,
 * and its verification. funding.manage and funding.verify are enforced by the database, never by this page.
 */
export default async function StaffFunding({ params }: Props) {
  const { lang, s, p, header, user } = await staffPage(params, "funding");
  const [projects, payments, uses] = await Promise.all([listFundingProjects(), listFundingPayments(), listFundUseData()]);
  return (
    <>
      <AdminPageHeader {...header} />
      {projects.kind === "forbidden" ? <p className={styles.empty} role="alert">{p.forbidden} {p.needs} funding.manage, funding.verify</p>
        : projects.kind === "error" || payments.kind === "error" ? <AdminErrorState text={s.loadError} retry={s.retry} />
        : <FundingAdmin lang={lang} d={p.funding} c={p.confirm} labels={p.table} projects={projects.rows} payments={payments.kind === "allowed" ? payments.rows : []} uses={uses.kind === "allowed" ? uses.rows[0] : { lines: [], projects: {} }} me={user.id} />}
      <AdminNotice title={p.waitingTitle} items={Object.values(p.funding.waiting)} />
    </>
  );
}
