import "server-only";
import type { Locale } from "@/lib/i18n/config";
import type { Listing } from "@/lib/markets/config";
import { demoListings, demoMarketsEnabled } from "@/lib/markets/demo";
import { createClient } from "@/lib/supabase/server";

/** One produce listing as the database holds it: no price, photograph or free description exists there. */
export type MarketListing = { id: string; produce: string; quantity: string | null; from: string | null; until: string | null; createdAt: string };
export type OwnNeed = { id: string; product: string; quantity: string | null; neededBy: string | null; status: "open" | "matched" | "closed" | "withdrawn"; createdAt: string };
export type OwnListing = MarketListing & { status: "submitted" | "approved" | "rejected" | "withdrawn" | "expired"; reviewNote: string | null };

/**
 * Member marketplace. Active members see listings TDSP staff have approved, and their own listings with the review
 * state. The database functions enforce both. Demo rows need their own non-production opt-in (TDSP_DEMO_MARKETS=1).
 */
export type MarketsState =
  | { kind: "demo"; listings: Listing[] }
  | { kind: "live"; approved: MarketListing[]; mine: OwnListing[]; needs: OwnNeed[] }
  | { kind: "error" };

type Row = { id: string; produce: string; quantity_note: string | null; available_from: string | null; available_until: string | null; created_at: string };
const toListing = (r: Row): MarketListing => ({ id: r.id, produce: r.produce, quantity: r.quantity_note, from: r.available_from, until: r.available_until, createdAt: r.created_at });

export async function getMarkets(lang: Locale): Promise<MarketsState> {
  if (demoMarketsEnabled()) return { kind: "demo", listings: demoListings(lang) };
  try {
    const supabase = await createClient();
    const [approved, mine, needs] = await Promise.all([supabase.rpc("get_approved_market_listings", { p_limit: 60 }), supabase.rpc("get_my_market_listings"), supabase.rpc("get_my_buyer_requirements")]);
    if (approved.error || mine.error || needs.error) return { kind: "error" };
    return {
      kind: "live",
      approved: (approved.data ?? []).map(toListing),
      mine: (mine.data ?? []).map((r) => ({ ...toListing(r), status: r.status as OwnListing["status"], reviewNote: r.review_note })),
      needs: (needs.data ?? []).map((r) => ({ id: r.id, product: r.product, quantity: r.quantity_note, neededBy: r.needed_by, status: r.status as OwnNeed["status"], createdAt: r.created_at })),
    };
  } catch {
    return { kind: "error" };
  }
}

export function getDemoMarket(lang: Locale, id: string): Listing | null {
  return demoMarketsEnabled() ? (demoListings(lang).find((l) => l.id === id) ?? null) : null;
}
