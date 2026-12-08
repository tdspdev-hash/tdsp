import "server-only";
import type { Locale } from "@/lib/i18n/config";
import { DOC_CATEGORIES, type DocCategory, type MemberDocument } from "@/lib/member-documents/config";
import { demoDocuments, demoDocumentsEnabled } from "@/lib/member-documents/demo";
import { realDocuments, realFilesOn } from "@/lib/member-documents/files";
import { getPublishedFiles } from "./published-documents";

/**
 * Member documents: the documents staff have published (all of them are public; the database has no members-only level).
 * Demo records need their own explicit non-production opt-in (TDSP_DEMO_DOCUMENTS=1).
 */
export type DocumentsState = { kind: "demo" | "live"; rows: MemberDocument[] } | { kind: "error" };
export const getDocuments = async (lang: Locale): Promise<DocumentsState> => {
  if (demoDocumentsEnabled()) {
    const real = realFilesOn() ? realDocuments(lang) : [];
    return { kind: "demo", rows: real.length ? real : demoDocuments(lang) }; // real client files replace the invented rows when present
  }
  const files = await getPublishedFiles();
  if (!files) return { kind: "error" };
  return {
    kind: "live",
    rows: files.map((f) => ({
      id: f.id,
      code: f.code ?? undefined,
      version: f.version,
      title: lang === "sw" ? f.titleSw : f.titleEn,
      description: lang === "sw" ? f.descSw : f.descEn,
      category: DOC_CATEGORIES.includes(f.category as DocCategory) ? (f.category as DocCategory) : "resources",
      visibility: "public",
      type: f.format,
      sizeKb: Math.max(1, Math.round(f.sizeBytes / 1000)),
      addedOn: f.effectiveDate ?? "",
      fileUrl: f.viewUrl,
      downloadUrl: f.downloadUrl,
    })),
  };
};
