import "server-only";

/**
 * The ONE gate for frontend demonstration data (design phase, before the Supabase schema exists).
 * Demo data is on when TDSP_DEMO_DATA=1 (everything) or the feature's own flag is 1, and it is ALWAYS refused when
 * VERCEL_ENV is "production". It is read on the server only: the browser can never switch it on or choose a category.
 * Later, Supabase-backed providers replace the demo providers behind the same typed data-access functions in lib/data/*;
 * see lib/demo-data/README.md.
 */
export type DemoFeature = "SERVICE_REQUESTS" | "MARKETS" | "TRAINING" | "DOCUMENTS" | "NOTIFICATIONS" | "PORTAL" | "JOBS";

/** These read the database now: the master switch leaves them alone and only their own flag shows demo rows. */
const CONNECTED: readonly DemoFeature[] = ["MARKETS", "DOCUMENTS"];

export function demoDataOn(feature: DemoFeature): boolean {
  if (process.env.VERCEL_ENV === "production") return false;
  return (process.env.TDSP_DEMO_DATA === "1" && !CONNECTED.includes(feature)) || process.env[`TDSP_DEMO_${feature}`] === "1";
}
