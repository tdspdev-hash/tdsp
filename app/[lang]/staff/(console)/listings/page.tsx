import { ListingsAdmin, NeedsAdmin } from "@/components/staff/ListingsAdmin";
import styles from "@/components/staff/Staff.module.css";
import { AdminEmptyState, AdminErrorState, AdminPageHeader } from "@/components/staff/ui";
import { listBuyerRequirements, listMarketListings } from "@/lib/data/staff";
import { staffMetadata, staffPage } from "@/lib/staff/page";

type Props = { params: Promise<{ lang: string }> };
export const generateMetadata = ({ params }: Props) => staffMetadata(params, "listings");

/** Review of members' market listings, and TDSP's matching of buyers' needs with approved ones. marketplace.manage is enforced by the database. */
export default async function StaffListings({ params }: Props) {
  const { lang, s, p, header } = await staffPage(params, "listings");
  const [list, needs] = await Promise.all([listMarketListings(), listBuyerRequirements()]);
  return (
    <>
      <AdminPageHeader {...header} />
      {list.kind === "error" ? <AdminErrorState text={s.loadError} retry={s.retry} />
        : list.kind === "forbidden" ? <p className={styles.empty} role="alert">{p.forbidden} {p.needs} marketplace.manage</p>
        : list.rows.length === 0 ? <AdminEmptyState title={p.listings.empty} />
        : <ListingsAdmin lang={lang} d={p.listings} c={p.confirm} labels={p.table} rows={list.rows} />}
      {list.kind === "allowed" && (
        <section className={styles.section} aria-labelledby="needs-title">
          <h2 id="needs-title">{p.listings.needs.title}</h2>
          {needs.kind !== "allowed" ? <AdminErrorState text={s.loadError} retry={s.retry} />
            : needs.rows.length === 0 ? <AdminEmptyState title={p.listings.needs.empty} />
            : <NeedsAdmin lang={lang} d={p.listings} c={p.confirm} labels={p.table} rows={needs.rows} listings={list.rows.filter((x) => x.status === "approved")} />}
        </section>
      )}
    </>
  );
}
