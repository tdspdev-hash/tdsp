import { AlertTriangle, Layers, Map, MapPin, Sprout, Users, UsersRound } from "lucide-react";
import { Breadcrumb } from "@/components/Breadcrumb";
import { DashboardStats, type Stat } from "@/components/staff/dashboard/DashboardStatCard";
import { AddFarmer } from "@/components/staff/farmers/AddFarmer";
import { FarmersOverview } from "@/components/staff/farmers/FarmersOverview";
import f from "@/components/staff/farmers/Farmers.module.css";
import styles from "@/components/staff/Staff.module.css";
import { AdminErrorState } from "@/components/staff/ui";
import { getFarmerGroupSummary, getOverview, listPlaces } from "@/lib/data/staff";
import { staffPath } from "@/lib/staff/config";
import { staffMetadata, staffPage } from "@/lib/staff/page";

type Props = { params: Promise<{ lang: string }> };
export const generateMetadata = ({ params }: Props) => staffMetadata(params, "farmers");
export const dynamic = "force-dynamic";

/**
 * Farmers & Groups: totals (admin_overview) and the counts by region and district (staff_farmer_group_summary).
 * Administrators can also add a farmer or group and list them by name under a district (migration 0048).
 */
export default async function StaffFarmers({ params }: Props) {
  const { lang, s, p, isAdmin } = await staffPage(params, "farmers");
  const d = p.farmers;
  const u = d.ui;
  const [o, summary, places] = await Promise.all([getOverview(), getFarmerGroupSummary(), isAdmin ? listPlaces() : null]);
  const n = (k: string) => (o.kind === "allowed" ? Number(o.value[k]) || 0 : 0);
  const rows = summary.kind === "ok" ? summary.rows : [];
  // The notice appears only while the database itself marks sample rows (is_sample); it disappears when they are removed.
  const sampleFarmers = rows.reduce((t, r) => t + r.farmersSample, 0), sampleGroups = rows.reduce((t, r) => t + r.groupsSample, 0);
  const stats: Stat[] = [
    { key: "farmers", Icon: Sprout, tone: "green", label: u.statFarmers, value: n("farmers") },
    { key: "groups", Icon: UsersRound, tone: "green", label: u.statGroups, value: n("groups") },
    { key: "regions", Icon: Map, tone: "green", label: u.statRegions, value: n("regions_with_farmers") },
    { key: "districts", Icon: MapPin, tone: "green", label: u.statDistricts, value: n("districts_with_farmers") },
  ];

  return (
    <>
      <div className={styles.crumb}><Breadcrumb label={s.panel.crumbLabel} items={[{ label: s.nav.dashboard, href: staffPath(lang, "dashboard") }, { label: s.nav.farmers }]} /></div>
      <header className={f.heading}>
        <span className={f.icon} aria-hidden="true"><Sprout size={28} /></span>
        <div><h1>{s.nav.farmers}</h1><p>{u.subtitle}</p></div>
      </header>
      {(sampleFarmers > 0 || sampleGroups > 0) && (
        <div className={f.notice} role="note" data-testid="sample-note">
          <AlertTriangle size={22} aria-hidden="true" />
          <div><strong>{u.noticeTitle}</strong><p>{d.sampleNote.replace("{farmers}", String(sampleFarmers)).replace("{groups}", String(sampleGroups))}</p></div>
        </div>
      )}
      {o.kind === "error" ? <AdminErrorState text={s.loadError} retry={s.retry} />
        : o.kind === "forbidden" ? <p className={styles.empty} role="alert">{p.forbidden} {p.needs} dashboard.view</p>
        : <div className={f.stats}><DashboardStats stats={stats} label={u.statsLabel} /></div>}
      {places && <AddFarmer d={d.add} places={places} />}
      {summary.kind === "ok" ? <FarmersOverview rows={summary.rows} d={d} canList={isAdmin} />
        : summary.kind === "missing" ? <p className={styles.msg} data-tone="bad" role="status">{d.needsUpdate}</p>
        : summary.kind === "error" ? <AdminErrorState text={s.loadError} retry={s.retry} />
        : null}
      {summary.kind === "ok" && (
        <aside className={f.important} aria-label={u.importantTitle}>
          <Layers size={22} aria-hidden="true" />
          <div><strong>{u.importantTitle}</strong><ul>{Object.values(d.waiting).map((x) => <li key={x}>{x}</li>)}</ul></div>
        </aside>
      )}
    </>
  );
}
