<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## TDSP project pointers

- Project rules: `CLAUDE.md` (scope, Supabase approval rules, reuse-never-duplicate, language and mobile-first rules). Read it before changing anything.
- All project markdown is in `docs/markdown-files/` (index: `README.md`; latest status: `28-current-status.md`; the folder holds exactly 30 files). `docs/markdown-files/_archive/` no longer exists. Put new markdown there and update its `README.md`.
- Supabase: live project only, no local database. Write access exists, but each migration needs Ecky's approval first, then verification. Never expose the service-role key or `SUPABASE_ACCESS_TOKEN`; never use a `NEXT_PUBLIC_` prefix for secrets.
- Do not commit or push unless asked. `docs/` and `CLAUDE.md` are gitignored (the repo is public).
