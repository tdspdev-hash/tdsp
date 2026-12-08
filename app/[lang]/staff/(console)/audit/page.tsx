import { AdminDataTable } from "@/components/staff/DataTable";
import styles from "@/components/staff/Staff.module.css";
import { AdminEmptyState, AdminErrorState, AdminPageHeader } from "@/components/staff/ui";
import { listAudit } from "@/lib/data/staff";
import { staffMetadata, staffPage } from "@/lib/staff/page";

type Props = { params: Promise<{ lang: string }> };
export const generateMetadata = ({ params }: Props) => staffMetadata(params, "audit");

/** Read only. Admins only (Row Level Security); entries can never be changed or deleted. */
export default async function StaffAudit({ params }: Props) {
  const { lang, s, p, header, isAdmin } = await staffPage(params, "audit");
  const d = p.audit;
  const list = isAdmin ? await listAudit(200) : null;
  const when = new Intl.DateTimeFormat(lang === "sw" ? "sw-TZ" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Dar_es_Salaam" });
  return (
    <>
      <AdminPageHeader {...header} />
      {!list ? <p className={styles.empty} role="alert">{d.adminOnly}</p>
        : list.kind !== "allowed" ? <AdminErrorState text={s.loadError} retry={s.retry} />
        : list.rows.length === 0 ? <AdminEmptyState title={d.empty} />
        : (
          <>
            <p className={styles.summary}>{d.latest}</p>
            <AdminDataTable
              columns={(["date", "actor", "action", "record", "details"] as const).map((key) => ({ key, label: d.cols[key] }))}
              rows={list.rows.map((e) => ({ id: e.id, filter: e.entity, cells: { date: e.createdAt ? when.format(new Date(e.createdAt)) : "-", actor: e.actor ?? d.system, action: e.action, record: e.entityId ? `${e.entity} ${e.entityId.slice(0, 8)}` : e.entity, details: e.details || "-" } }))}
              filters={[...new Set(list.rows.map((e) => e.entity))].map((v) => ({ value: v, label: v }))}
              labels={p.table}
              pageSize={20}
            />
          </>
        )}
    </>
  );
}
