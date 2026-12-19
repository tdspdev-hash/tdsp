import { Ban, ShieldCheck, UserCog, Users } from "lucide-react";
import { DashboardStats, type Stat } from "@/components/staff/dashboard/DashboardStatCard";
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
  const rows = list && list.kind === "allowed" ? list.rows : [];
  const has = (r: string) => rows.filter((x) => x.roles.includes(r)).length;
  const stats: Stat[] = [
    { key: "t", Icon: Users, tone: "green", label: d.kpi.total, value: rows.length, note: d.kpi.note },
    { key: "a", Icon: UserCog, tone: "green", label: d.kpi.admins, value: has("admin") },
    { key: "s", Icon: ShieldCheck, tone: "gold", label: d.kpi.supers, value: has("super_admin") },
    { key: "o", Icon: Ban, tone: "grey", label: d.kpi.others, value: rows.filter((x) => !x.roles.some((r) => r === "admin" || r === "super_admin")).length },
  ];
  return (
    <>
      <AdminPageHeader {...header} />
      {rows.length > 0 && <DashboardStats stats={stats} label={d.kpi.total} />}
      {!list ? <p className={styles.empty} role="alert">{d.adminOnly}</p>
        : list.kind !== "allowed" ? <AdminErrorState text={s.loadError} retry={s.retry} />
        : list.rows.length === 0 ? <AdminEmptyState title={d.empty} />
        : <StaffAdmin lang={lang} d={d} c={p.confirm} labels={p.table} rows={list.rows} selfId={user.id} />}
      <AdminNotice title={p.waitingTitle} items={Object.values(d.waiting)} />
    </>
  );
}
