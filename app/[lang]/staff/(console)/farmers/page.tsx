import { Map, MapPin, Sprout, Users } from "lucide-react";
import { FarmersAdmin } from "@/components/staff/FarmersAdmin";
import styles from "@/components/staff/Staff.module.css";
import { AdminEmptyState, AdminErrorState, AdminNotice, AdminPageHeader, AdminStatCard } from "@/components/staff/ui";
import { getFarmerGroupSummary, getOverview } from "@/lib/data/staff";
import { staffMetadata, staffPage } from "@/lib/staff/page";

type Props = { params: Promise<{ lang: string }> };
export const generateMetadata = ({ params }: Props) => staffMetadata(params, "farmers");
export const dynamic = "force-dynamic";

/**
 * Farmers and groups: the totals (admin_overview) and, when migration 0031 is installed, the counts by region and district.
 * The tables hold counts and locations only (no names or contacts); a directory would need TDSP's decision on what to collect.
 */
export default async function StaffFarmers({ params }: Props) {
  const { s, p, header } = await staffPage(params, "farmers");
  const d = p.farmers;
  const [o, summary] = await Promise.all([getOverview(), getFarmerGroupSummary()]);
  const n = (k: string) => (o.kind === "allowed" ? Number(o.value[k]) || 0 : 0);
  const rows = summary.kind === "ok" ? summary.rows : [];
  const sampleFarmers = rows.reduce((t, r) => t + r.farmersSample, 0), sampleGroups = rows.reduce((t, r) => t + r.groupsSample, 0);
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
      {(sampleFarmers > 0 || sampleGroups > 0) && <p className={styles.msg} data-tone="bad" role="note" data-testid="sample-note">{d.sampleNote.replace("{farmers}", String(sampleFarmers)).replace("{groups}", String(sampleGroups))}</p>}
      {summary.kind === "ok" ? (
        <section className={styles.section} aria-labelledby="fm-region">
          <h2 id="fm-region">{d.byRegionTitle}</h2>
          <p className={styles.muted}>{d.byRegionNote}</p>
          <FarmersAdmin rows={summary.rows} d={d} labels={p.table} />
        </section>
      ) : summary.kind === "missing" ? <p className={styles.msg} data-tone="bad" role="status">{d.needsUpdate}</p>
        : summary.kind === "error" ? <AdminErrorState text={s.loadError} retry={s.retry} />
        : null}
      {o.kind === "allowed" && n("farmers") === 0 && n("groups") === 0 && <AdminEmptyState title={d.emptyTitle} text={d.emptyText} />}
      <AdminNotice title={p.waitingTitle} items={Object.values(d.waiting)} />
    </>
  );
}
