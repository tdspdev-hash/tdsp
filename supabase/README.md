# Supabase

Status (updated 1 Dec 2026, after applying 0003 then 0002). **A local migration file is NOT proof of what is in the live project.** Check `list_migrations` (read-only MCP) and run the verification scripts; never trust a file header.

| Migration | Live state (reported 1 Dec 2026, read-only MCP) | Notes |
|---|---|---|
| `0001_identity` | **Applied** (20261120052716) | profiles, user_roles, audit_log, sign-up trigger; V1-V10 and a 27-test behaviour script passed when applied |
| `0004_projects` | **Applied** (20261120133130) | information-only project tables with 3 labelled sample rows; independent of 0002/0003 |
| `0003_applicant_private_details` | **Applied 1 Dec 2026** (20261201124451); read-only checks passed, behaviour/Storage tests NOT run | date of birth, identification, photograph; permissions; private bucket; depends on 0001 |
| `0005_membership_entitlements` | **NOT applied** (prepared 2 Dec 2026) | approved category + validity on memberships, entitlement tables and server checks, permission-based admission and category/status changes; depends on 0001, 0003, 0002; adds columns/tables and REPLACES `review_membership_application` |
| `0002_membership` | **Applied 1 Dec 2026** (20261201124529) after 0003; read-only checks passed; `minimum_age_years` not set, so submission fails closed | applications and member numbers; depends on 0001 AND 0003 |

**Order used: 0001 -> 0003 -> 0002 (all applied).** 0004 is independent. Do not apply 0002 before 0003: its submit function reads the 0003 table. A receipts bucket (payments) is a different, later piece of work and has no migration yet.

Reviewed SQL is applied by Ecky in the Dashboard SQL Editor as `postgres` (or, when explicitly authorised, through the MCP) and then verified; the MCP stays `read_only=true` otherwise. Scripts are in `verification/`: `*_verify.sql` are read-only checks; `*_behaviour_test.sql` are rolled-back write tests (SQL Editor only). The behaviour tests use SQL row policies and **do not prove Storage API behaviour** (real uploads, signed URLs, size/MIME limits): see `docs/markdown-files/27-operational-documents-and-test-plans.md (Part: 27-storage-api-manual-test-plan.md)`. This folder is the place for migrations.

Conventions for Milestone 2:

- One migration per change, in `supabase/migrations/`, timestamped.
- Enable Row Level Security on every table in `public`. No table without policies.
- Separate statuses: `payment_status`, `membership_status`, `account_status`. A valid login never implies approved membership.
- Members can read only their own rows. Members can never write their own status, type or approval fields.
- Approvals, payment verification, free-membership grants and suspensions are admin-only and are checked on the server as well as by RLS.
- Approval history is append-only and not writable by members.
- Receipts go in a private storage bucket with owner/admin-only access.
- The service-role key is never used in browser code.

## MCP connection state (record of 1 Dec 2026)

- Before the change: the project-scope Supabase MCP in `~/.claude.json` had the URL `https://mcp.supabase.com/mcp?project_ref=<project>&features=database,docs` with **no `read_only=true`**. A read-only probe (`select current_setting('transaction_read_only')`) returned `off`, i.e. the connection could write. `CLAUDE.md` says it must be `read_only=true`.
- Change made: removed and re-added the local-scope server `supabase` with the same project and features plus **`read_only=true`** (`claude mcp remove supabase -s local`, then `claude mcp add --transport http -s local supabase "<url>&read_only=true&features=database,docs"`). No database object, migration, policy, bucket or setting was touched.
- State now (verified): the configuration lists `read_only=true`; `claude mcp get supabase` shows "Needs authentication" (re-adding the server dropped its sign-in).
- **Not yet verified:** that the live connection is read-only. It needs re-authentication and a reconnect (`/mcp`, or restart Claude Code); after that, `select current_setting('transaction_read_only')` must return `on`. Until then do not rely on the MCP being read-only, and do not use it for writes.
