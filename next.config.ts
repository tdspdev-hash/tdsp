import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components (and partial prefetching), enabled by the create-next-app
  // scaffold, are deliberately OFF. With them on, Next keeps previously visited
  // routes alive in hidden DOM, which duplicated the header and element ids
  // when switching language. Revisit only if there is a measured need.
  cacheComponents: false,
  // Lets the Supabase test config build into its own folder (NEXT_DIST_DIR); default unchanged.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  poweredByHeader: false,
  // Basic browser protections on every response. The Content-Security-Policy is set per request in proxy.ts (lib/csp.ts).
  // The staff "Audit Logs" page is now "System Activities": keep old bookmarks working.
  async redirects() {
    return [
      { source: "/:lang(en|sw)/staff/audit", destination: "/:lang/staff/system-activities", permanent: false },
      { source: "/:lang(en|sw)/staff/audit-logs", destination: "/:lang/staff/system-activities", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
