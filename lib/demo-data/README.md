# Frontend demonstration data

Design phase only. Nothing here touches Supabase, and nothing here runs in production (`VERCEL_ENV=production` always refuses it).

Switch: `TDSP_DEMO_DATA=1` turns everything on; `TDSP_DEMO_<FEATURE>=1` (SERVICE_REQUESTS, MARKETS, TRAINING, DOCUMENTS, NOTIFICATIONS, PORTAL) turns on one feature. Read on the server only.

Layout: each feature keeps its fixtures in a server-only `lib/<feature>/demo.ts` (markets, training, member-documents, notifications, service-requests) or `lib/demo-data/*.ts` (dashboard usage, membership documents). Pages never import fixtures: they call the data-access functions in `lib/data/*` (`getMyNotifications`, `getMarkets`, ...), which return a typed state (`demo`, `available`, `unavailable`).

Categories (Kawaida, Hai, Premium): use the existing test accounts (tdspdev+kawaida / +hai / +premium). The category always comes from the server-verified membership record, never from the browser.

Replacing with Supabase: in each `lib/data/<feature>.ts`, delete the demo branch and return the Supabase rows (mapped to the same types). Presentation components are unchanged because they only receive the typed data. Migrations 0006 (notifications) and 0007 (service requests) are prepared, not applied.
