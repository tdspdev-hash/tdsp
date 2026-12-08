/** Member "Nyaraka" (documents) rules shared by server and client code. Holds no data. */
export const DOC_CATEGORIES = ["policy", "forms", "reports", "publications", "resources"] as const;
export type DocCategory = (typeof DOC_CATEGORIES)[number];
export const DOC_VISIBILITIES = ["public", "members"] as const;
export type DocVisibility = (typeof DOC_VISIBILITIES)[number];
export const DOC_TYPES = ["pdf", "docx", "xlsx"] as const;
export type DocType = (typeof DOC_TYPES)[number];
export const DOC_SORTS = ["newest", "oldest", "name", "size"] as const;
export type DocSort = (typeof DOC_SORTS)[number];

export type MemberDocument = {
  id: string;
  title: string;
  description: string;
  code?: string;
  version?: string;
  category: DocCategory;
  visibility: DocVisibility;
  type: DocType;
  sizeKb: number;
  addedOn: string; // YYYY-MM-DD
  /** URL of a real file. Absent for demo rows, which have no file behind them. */
  fileUrl?: string;
  /** Link that saves the file; demo files use fileUrl?download=1. */
  downloadUrl?: string;
};

export type DocFilters = { category: DocCategory | "all"; type: DocType | "all"; visibility: DocVisibility | "all"; sort: DocSort; query: string };

/** Counts come from the records. Downloads are NOT counted: no download records exist. */
export const countStats = (rows: readonly MemberDocument[]) => ({
  total: rows.length,
  public: rows.filter((d) => d.visibility === "public").length,
  members: rows.filter((d) => d.visibility === "members").length,
});
export const countByCategory = (rows: readonly MemberDocument[], c: DocCategory | "all") => (c === "all" ? rows.length : rows.filter((d) => d.category === c).length);

export function filterDocuments(rows: readonly MemberDocument[], f: DocFilters): MemberDocument[] {
  const q = f.query.trim().toLowerCase();
  const list = rows.filter(
    (d) =>
      (f.category === "all" || d.category === f.category) &&
      (f.type === "all" || d.type === f.type) &&
      (f.visibility === "all" || d.visibility === f.visibility) &&
      (!q || [d.title, d.description, d.code ?? ""].some((v) => v.toLowerCase().includes(q))),
  );
  const by: Record<DocSort, (a: MemberDocument, b: MemberDocument) => number> = {
    newest: (a, b) => b.addedOn.localeCompare(a.addedOn),
    oldest: (a, b) => a.addedOn.localeCompare(b.addedOn),
    name: (a, b) => a.title.localeCompare(b.title),
    size: (a, b) => b.sizeKb - a.sizeKb,
  };
  return list.sort(by[f.sort]);
}

/** "320 KB" under 1 MB, otherwise "1.8 MB". */
export const formatSize = (kb: number) => (kb < 1000 ? `${kb} KB` : `${(kb / 1000).toFixed(1)} MB`);
