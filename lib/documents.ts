/**
 * Document Centre rules shared by server and client code. Holds no data: the list comes from the database
 * (lib/documents-server.ts). Staff publish from Staff > Documents; only public documents exist there.
 */
export const DOCUMENT_CATEGORIES = ["policy", "training", "reports", "publications", "other"] as const;
export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];

export type DocumentRecord = {
  id: string;
  title: { sw: string; en: string };
  description?: { sw: string; en: string };
  category: DocumentCategory;
  /** Document ID as TDSP staff typed it, and the version label. */
  code?: string;
  version?: string;
  /** Short-lived download link to the stored file. */
  href: string;
  format: "PDF" | "DOCX";
  sizeBytes: number;
  /** ISO date (YYYY-MM-DD), empty when staff gave none. */
  publishedAt: string;
  /** At most one featured document is shown in the right-hand card. */
  featured?: boolean;
};

export function isCategory(value: string | undefined): value is DocumentCategory {
  return !!value && (DOCUMENT_CATEGORIES as readonly string[]).includes(value);
}

/** Case-insensitive search over title, description and category; optional category filter. */
export function filterDocuments(
  list: DocumentRecord[],
  opts: { query?: string; category?: DocumentCategory },
  lang: "sw" | "en",
): DocumentRecord[] {
  const q = (opts.query ?? "").trim().toLowerCase();
  return list.filter((d) => {
    if (opts.category && d.category !== opts.category) return false;
    if (!q) return true;
    const hay = [d.title[lang], d.title.sw, d.title.en, d.description?.[lang] ?? "", d.code ?? "", d.category].join(" ").toLowerCase();
    return hay.includes(q);
  });
}

export function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function formatDate(iso: string, lang: "sw" | "en"): string {
  return new Intl.DateTimeFormat(lang === "sw" ? "sw-TZ" : "en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(iso));
}
