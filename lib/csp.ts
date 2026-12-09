/**
 * Content-Security-Policy for the site (set per request in proxy.ts so scripts can carry a nonce).
 * Staged rollout: CSP_MODE=report-only (the default) sends Content-Security-Policy-Report-Only, which blocks nothing and
 * only logs violations in the browser console; CSP_MODE=enforce sends the blocking header. No unsafe-eval in production
 * (development needs it for hot reload), no wildcard hosts, no third-party script hosts.
 * KNOWN LIMIT: scripts allow 'unsafe-inline'. The public pages are statically generated, so a per-request nonce cannot
 * be attached to Next.js's inline bootstrap scripts (tested: a nonce policy blocked every script on a production build).
 * Tightening this needs dynamic rendering or Next's experimental SRI hashes; treat it as a later hardening step.
 */
export function buildCsp(supabaseUrl: string | undefined): { name: string; value: string } {
  const dev = process.env.NODE_ENV !== "production";
  let supabase = "";
  let supabaseWs = "";
  try {
    if (supabaseUrl) {
      const u = new URL(supabaseUrl);
      supabase = u.origin;
      supabaseWs = `wss://${u.host}`;
    }
  } catch {
    /* an invalid URL simply adds no Supabase source */
  }
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' blob: data: ${supabase}`.trim(),
    "font-src 'self'",
    `connect-src 'self' ${supabase} ${supabaseWs}${dev ? " ws:" : ""}`.replace(/\s+/g, " ").trim(),
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    ...(dev ? [] : ["upgrade-insecure-requests"]),
  ];
  const enforce = process.env.CSP_MODE === "enforce";
  return { name: enforce ? "Content-Security-Policy" : "Content-Security-Policy-Report-Only", value: directives.join("; ") };
}
