import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FileText } from "lucide-react";
import { Breadcrumb } from "@/components/Breadcrumb";
import { DocumentsHead, DocumentsView } from "@/components/member/documents/DocumentsView";
import pm from "@/components/member/Profile.module.css";
import rq from "@/components/member/requests/Requests.module.css";
import { memberPath, publicPageFor } from "@/components/member/sections";
import { requireMember } from "@/lib/auth/member";
import { getDocuments } from "@/lib/data/member-documents";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).portal.nav.documents } : {};
}

/** Nyaraka: the documents TDSP staff have published, from the database. */
export default async function DocumentsPage({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { membership } = await requireMember(lang);
  if (membership.kind !== "active") return null;
  const d = getDictionary(lang).portal;
  const p = d.documentsPage;
  const state = await getDocuments(lang);
  const publicPage = publicPageFor(lang, "documents");

  return (
    <>
      <div className={pm.crumb}>
        <Breadcrumb label={p.crumbLabel} items={[{ label: d.nav.dashboard, href: memberPath(lang, "dashboard") }, { label: d.nav.documents }]} />
      </div>
      {state.kind !== "error" && state.rows.length > 0 ? (
        <DocumentsView lang={lang} title={p.heading} dict={p} rows={state.rows} live={state.kind === "live"} />
      ) : (
        <div className={rq.page}>
          <DocumentsHead title={p.heading} subtitle={p.subtitle} />
          <div className={rq.empty} role={state.kind === "error" ? "alert" : "status"} data-testid={state.kind === "error" ? "load-error" : "empty"}>
            <FileText size={36} aria-hidden="true" />
            <strong>{state.kind === "error" ? p.loadError : p.emptyTitle}</strong>
            {state.kind !== "error" && <p>{p.empty}</p>}
            {publicPage && <Link href={publicPage} className={rq.btnOutline}>{p.publicPage}</Link>}
          </div>
        </div>
      )}
    </>
  );
}
