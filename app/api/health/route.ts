import { NextResponse } from "next/server";

/** Public liveness check for uptime monitors: says only that the app is running, and which deployment. No secrets, no data. */
export const dynamic = "force-dynamic";
export function GET() {
  return NextResponse.json(
    { status: "ok", version: (process.env.VERCEL_GIT_COMMIT_SHA ?? "local").slice(0, 7) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
