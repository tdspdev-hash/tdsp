/** Member "Masoko" (marketplace) rules shared by server and client code. Holds no data. */
export const MARKET_CATEGORIES = ["kilimo", "ufundi", "teknolojia", "biashara", "huduma"] as const;
export type MarketCategory = (typeof MARKET_CATEGORIES)[number];
export type ListingStatus = "active" | "review" | "expired";
export const SORTS = ["newest", "priceAsc", "priceDesc", "title"] as const;
export type MarketSort = (typeof SORTS)[number];

export type Listing = {
  id: string;
  category: MarketCategory;
  title: string;
  description: string;
  area: string;
  region: string;
  /** TSh. null = price on request (never a guess). */
  price: number | null;
  unit: string | null;
  /** "TSh 10,000+" style open-ended price. */
  plus: boolean;
  status: ListingStatus;
  createdAt: string;
  image: string | null;
};

export type MarketFilters = { category: MarketCategory | "all"; region: string; query: string; sort: MarketSort; categoryLabel: (c: MarketCategory) => string };

export const countStats = (rows: readonly Listing[]) => ({
  total: rows.length,
  active: rows.filter((l) => l.status === "active").length,
  review: rows.filter((l) => l.status === "review").length,
  expired: rows.filter((l) => l.status === "expired").length,
});

export function filterListings(rows: readonly Listing[], f: MarketFilters): Listing[] {
  const q = f.query.trim().toLowerCase();
  const out = rows.filter(
    (l) =>
      (f.category === "all" || l.category === f.category) &&
      (f.region === "all" || l.region === f.region) &&
      (!q || [l.title, l.description, l.area, l.region, f.categoryLabel(l.category)].some((v) => v.toLowerCase().includes(q))),
  );
  const byPrice = (a: Listing, b: Listing, dir: 1 | -1) => (a.price === null ? 1 : b.price === null ? -1 : (a.price - b.price) * dir);
  return out.sort((a, b) =>
    f.sort === "priceAsc" ? byPrice(a, b, 1) : f.sort === "priceDesc" ? byPrice(a, b, -1) : f.sort === "title" ? a.title.localeCompare(b.title) : b.createdAt.localeCompare(a.createdAt),
  );
}

export const formatPrice = (l: Pick<Listing, "price" | "unit" | "plus">, onRequest: string) =>
  l.price === null ? onRequest : `TSh ${l.price.toLocaleString("en-US")}${l.plus ? "+" : ""}${l.unit ? ` / ${l.unit}` : ""}`;
