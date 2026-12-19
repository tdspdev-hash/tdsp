import { ProvidersView } from "@/components/staff/providers/ProvidersView";
import styles from "@/components/staff/Staff.module.css";
import { AdminErrorState, AdminNotice, AdminPageHeader } from "@/components/staff/ui";
import { listProviderCategories, listProviders } from "@/lib/data/staff";
import { staffMetadata, staffPage } from "@/lib/staff/page";

type Props = { params: Promise<{ lang: string }> };
export const generateMetadata = ({ params }: Props) => staffMetadata(params, "providers");

/** The service provider directory. providers.manage is enforced by the database. */
export default async function StaffProviders({ params }: Props) {
  const { lang, s, p, header } = await staffPage(params, "providers");
  const [list, categories] = await Promise.all([listProviders(), listProviderCategories()]);
  return (
    <>
      <AdminPageHeader {...header} title={p.providers.ui.title} text={p.providers.ui.text} />
      {list.kind === "forbidden" ? <p className={styles.empty} role="alert">{p.forbidden} {p.needs} providers.manage</p>
        : list.kind === "error" || !categories ? <AdminErrorState text={s.loadError} retry={s.retry} />
        : <ProvidersView lang={lang} d={p.providers} c={p.confirm} labels={p.activities.log.table} rows={list.rows} categories={categories} />}
      <AdminNotice title={p.waitingTitle} items={Object.values(p.providers.waiting)} />
    </>
  );
}
