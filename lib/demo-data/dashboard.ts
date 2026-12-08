import "server-only";
import type { MembershipCategoryKey } from "@/lib/membership/categories";
import { demoDataOn } from "./gate";

export type DemoUsage = { percent: number };

/**
 * Frontend demonstration of the "Matumizi Yangu" ring on the dashboard. Usage is not tracked anywhere yet, so the
 * percentage is an illustration chosen from the member's SERVER-verified category (never from the browser).
 * A Supabase provider would compute it from real usage records.
 */
const BY_CATEGORY: Record<MembershipCategoryKey, number> = { kawaida: 40, hai: 75, premium: 90 };

export function getDemoUsage(category: MembershipCategoryKey | null): DemoUsage | null {
  if (!demoDataOn("PORTAL") || !category) return null;
  return { percent: BY_CATEGORY[category] };
}
