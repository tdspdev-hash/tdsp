import { RequestsAdmin } from "@/components/staff/RequestsAdmin";
import styles from "@/components/staff/Staff.module.css";
import { AdminErrorState, AdminNotice, AdminPageHeader } from "@/components/staff/ui";
import { listServiceRequests } from "@/lib/data/staff";
import { staffMetadata, staffPage } from "@/lib/staff/page";

type Props = { params: Promise<{ lang: string }> };
export const generateMetadata = ({ params }: Props) => staffMetadata(params, "requests");

export default async function StaffRequests({ params }: Props) {
  const { lang, s, p, header } = await staffPage(params, "requests");
  const list = await listServiceRequests();
  return (
    <>
      <AdminPageHeader {...header} />
      {list.kind === "error" ? <AdminErrorState text={s.loadError} retry={s.retry} />
        : list.kind === "forbidden" ? <p className={styles.empty} role="alert">{p.forbidden} {p.needs} services.manage</p>
        : <RequestsAdmin lang={lang} d={p.requests} labels={p.table} rows={list.rows} />}
      <AdminNotice title={p.waitingTitle} items={Object.values(p.requests.waiting)} />
    </>
  );
}
