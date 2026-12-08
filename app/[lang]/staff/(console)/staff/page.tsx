import { StaffAdmin } from "@/components/staff/StaffAdmin";
import styles from "@/components/staff/Staff.module.css";
import { AdminEmptyState, AdminErrorState, AdminNotice, AdminPageHeader } from "@/components/staff/ui";
import { listStaff } from "@/lib/data/staff";
import { staffMetadata, staffPage } from "@/lib/staff/page";

type Props = { params: Promise<{ lang: string }> };
export const generateMetadata = ({ params }: Props) => staffMetadata(params, "staff");

export default async function StaffPeople({ params }: Props) {
  const { lang, s, p, header, user, isAdmin } = await staffPage(params, "staff");
  const d = p.staff;
  const list = isAdmin ? await listStaff() : null;
  return (
    <>
      <AdminPageHeader {...header} />
      {!list ? <p className={styles.empty} role="alert">{d.adminOnly}</p>
        : list.kind !== "allowed" ? <AdminErrorState text={s.loadError} retry={s.retry} />
        : list.rows.length === 0 ? <AdminEmptyState title={d.empty} />
        : <StaffAdmin lang={lang} d={d} c={p.confirm} labels={p.table} rows={list.rows} selfId={user.id} />}
      <AdminNotice title={p.waitingTitle} items={Object.values(d.waiting)} />
    </>
  );
}
