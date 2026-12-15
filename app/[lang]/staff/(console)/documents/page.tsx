import { DocumentsAdmin } from "@/components/staff/DocumentsAdmin";
import { AdminErrorState, AdminNotice, AdminPageHeader } from "@/components/staff/ui";
import { listAllDocuments, listDocumentCategories } from "@/lib/data/staff";
import { staffMetadata, staffPage } from "@/lib/staff/page";

type Props = { params: Promise<{ lang: string }> };
export const generateMetadata = ({ params }: Props) => staffMetadata(params, "documents");
export const dynamic = "force-dynamic";

/** Uploading and publishing need documents.manage; the database and storage rules refuse anyone else. Drafts are listed once migration 0032 is installed. */
export default async function StaffDocuments({ params }: Props) {
  const { lang, s, p, header } = await staffPage(params, "documents");
  const [list, categories] = await Promise.all([listAllDocuments(), listDocumentCategories()]);
  return (
    <>
      <AdminPageHeader {...header} />
      {list.kind !== "allowed" ? <AdminErrorState text={s.loadError} retry={s.retry} /> : <DocumentsAdmin lang={lang} d={p.documents} c={p.confirm} labels={p.table} rows={list.rows} categories={categories} drafts={list.drafts} />}
      <AdminNotice title={p.waitingTitle} items={Object.values(p.documents.waiting)} />
    </>
  );
}
