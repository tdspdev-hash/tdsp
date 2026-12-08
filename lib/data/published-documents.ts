import "server-only";
import { createPublicClient } from "@/lib/supabase/public";

export type PublishedFile = {
  id: string; titleSw: string; titleEn: string; descSw: string; descEn: string; category: string | null;
  code: string | null; version: string;
  format: "pdf" | "docx"; sizeBytes: number; effectiveDate: string | null; viewUrl: string; downloadUrl: string;
};

/**
 * Documents staff have published. The database function returns published ones only and the storage policy lets
 * anyone read exactly those files, so no session or service key is used. Links expire after an hour.
 * null = a read failed (the page says so); [] = nothing published.
 */
export async function getPublishedFiles(): Promise<PublishedFile[] | null> {
  const supabase = createPublicClient();
  if (!supabase) return []; // no database configured: nothing can have been published
  try {
    const { data, error } = await supabase.rpc("get_published_documents", { p_limit: 60 });
    if (error || !data) return null;
    if (!data.length) return [];
    const signed = await supabase.storage.from("documents").createSignedUrls(data.map((d) => d.storage_path), 3600);
    if (signed.error) return null;
    const urls = new Map(signed.data.map((s) => [s.path, s.signedUrl]));
    return data.flatMap((d) => {
      const viewUrl = urls.get(d.storage_path);
      if (!viewUrl) return []; // no dead links
      const format = d.file_format === "docx" ? ("docx" as const) : ("pdf" as const);
      const name = `${d.title_en.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "") || "document"}.${format}`;
      return [{
        id: d.id, titleSw: d.title_sw, titleEn: d.title_en, descSw: d.description_sw ?? "", descEn: d.description_en ?? "", category: d.category_key, code: d.document_code, version: d.version_label,
        format, sizeBytes: Number(d.size_bytes), effectiveDate: d.effective_date, viewUrl, downloadUrl: `${viewUrl}&download=${encodeURIComponent(name)}`,
      }];
    });
  } catch {
    return null;
  }
}
