import { Map, MapPin, Sprout, Users } from "lucide-react";
import styles from "@/components/staff/Staff.module.css";
import { AdminEmptyState, AdminErrorState, AdminNotice, AdminPageHeader, AdminStatCard } from "@/components/staff/ui";
import { getOverview } from "@/lib/data/staff";
import { staffMetadata, staffPage } from "@/lib/staff/page";

type Props = { params: Promise<{ lang: string }> };
export const generateMetadata = ({ params }: Props) => staffMetadata(params, "farmers");

export default async function StaffFarmers({ params }: Props) {
  const { s, p, header } = await staffPage(params, "farmers");
  const d = p.farmers;
  const o = await getOverview();
  const n = (k: string) => (o.kind === "allowed" ? Number(o.value[k]) || 0 : 0);
  return (
    <>
      <AdminPageHeader {...header} />
      {o.kind === "error" ? <AdminErrorState text={s.loadError} retry={s.retry} /> : o.kind === "forbidden" ? <p className={styles.empty} role="alert">{p.forbidden} {p.needs} dashboard.view</p> : (
        <div className={styles.stats}>
          <AdminStatCard Icon={Sprout} label={d.farmers} value={n("farmers")} />
          <AdminStatCard Icon={Users} label={d.groups} value={n("groups")} />
          <AdminStatCard Icon={Map} label={d.regions} value={n("regions_with_farmers")} />
          <AdminStatCard Icon={MapPin} label={d.districts} value={n("districts_with_farmers")} />
        </div>
      )}
      <AdminEmptyState title={d.emptyTitle} text={d.emptyText} />
      <AdminNotice title={p.waitingTitle} items={Object.values(d.waiting)} />
    </>
  );
}
