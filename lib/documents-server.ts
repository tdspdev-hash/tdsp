import "server-only";
import { getPublishedFiles } from "./data/published-documents";
import { isCategory, type DocumentRecord } from "./documents";

/** The public Document Centre's list, from the database. null when it could not be read. */
export async function publishedDocuments(): Promise<DocumentRecord[] | null> {
  const files = await getPublishedFiles();
  return files && files.map((f) => ({
    id: f.id,
    title: { sw: f.titleSw, en: f.titleEn },
    description: f.descSw || f.descEn ? { sw: f.descSw, en: f.descEn } : undefined,
    category: isCategory(f.category ?? undefined) ? (f.category as DocumentRecord["category"]) : "other",
    href: f.downloadUrl,
    code: f.code ?? undefined,
    version: f.version,
    format: f.format === "docx" ? "DOCX" : "PDF",
    sizeBytes: f.sizeBytes,
    publishedAt: f.effectiveDate ?? "",
  }));
}
