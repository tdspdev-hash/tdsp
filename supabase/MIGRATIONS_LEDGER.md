# Migrations ledger

Updated 5 December 2026 (after 0011-0017 were applied to DEV). This ledger, not a file header, is the record of what is applied where. The headers inside the older migration files (0001-0008b) still say "PREPARED, NOT APPLIED" in places; they were not edited (applied files are frozen). 0011-0016 carry an accurate APPLIED header.

## Rules
1. Forward-only: an applied migration file is never edited; fix forward with a new file.
2. One file, one review, one apply, one verification.
3. DEV first, verify, then PROD (only from `main`, only with Ecky's approval of the exact file and execution step). PROD has had **no** migration and was not accessed in this work.
4. Apply through the channel that writes a history row (MCP `apply_migration`). The file is then renamed to the version the history assigned, so file name, history and replay order agree.
5. After every apply, update this ledger and re-take `verification/schema_fingerprint.sql`.

## DEV (`tdsp-dev`, ref qpeqnnfnmoancrotoliv) state, from `supabase_migrations.schema_migrations` (5 Dec 2026)
| Migration | History version | File (current name) | How it got there | Verified |
|---|---|---|---|---|
| 0001 identity | 20261120052716 | `20261120052716_0001_identity.sql` | migration channel | per earlier docs |
| 0004 projects | 20261120133130 | `20261120133130_0004_projects.sql` | migration channel | per earlier docs |
| 0003 applicant private details | 20261201124451 | `20261201124451_0003_applicant_private_details.sql` | migration channel | read-only checks |
| 0002 membership | 20261201124529 | `20261201124529_0002_membership.sql` | migration channel | read-only checks |
| 0010 member avatars | 20261204100000 | `20261204100000_0010_member_avatars.sql` | Management API (4 Dec) | policies read; **upload untested** |
| 0005 membership entitlements | 20261205072439 | `20261205072439_0005_membership_entitlements.sql` | objects applied earlier through the SQL Editor (date unrecorded, on or before 3 Dec); history row added 5 Dec by reconciliation after checks V1-V8 matched the file | 5 Dec: all checks matched |
| 0006 member notifications | 20261205072509 | `20261205072509_0006_member_notifications.sql` | migration channel, 5 Dec | rolled-back behaviour test passed |
| 0007 service requests | 20261205072549 | `20261205072549_0007_service_requests.sql` | migration channel, 5 Dec, after removing the per-type entitlement check | rolled-back test passed (its 10-per-24h limit was removed by 0011, decision D-7) |
| 0008a super_admin | 20261205072625 | `20261205072625_0008a_super_admin_role.sql` | migration channel, 5 Dec | enum `staff, admin, super_admin` |
| 0008b permissions and role management | 20261205073025 | `20261205073025_0008b_permissions_and_role_management.sql` | migration channel, 5 Dec | rolled-back test passed |
| 0011 reference, locations and routing | 20261205092657 | `20261205092657_0011_reference_locations_and_routing.sql` | MCP apply_migration, 5 Dec | `0011_verify.sql` Part A 25/25 (after correcting a check that compared an escaped array string; the database was right); Part B 65/65, rolled back |
| 0012 farmers and groups (counts only) | 20261205092815 | `20261205092815_0012_farmers_and_groups.sql` (history name `0012_farmers_and_groups_counts`) | MCP apply_migration, 5 Dec | `0012_0016_verify.sql` |
| 0013 service providers | 20261205092834 | `20261205092834_0013_service_providers.sql` | MCP apply_migration, 5 Dec | `0012_0016_verify.sql` |
| 0014 marketplace | 20261205092905 | `20261205092905_0014_marketplace.sql` | MCP apply_migration, 5 Dec | `0012_0016_verify.sql` |
| 0015 public documents | 20261205093017 | `20261205093017_0015_public_documents.sql` | MCP apply_migration, 5 Dec | `0012_0016_verify.sql` (storage policies exercised with a simulated object) |
| 0016 dashboard and reports | 20261205093033 | `20261205093033_0016_dashboard_and_reports.sql` | MCP apply_migration, 5 Dec | `0012_0016_verify.sql` |
| 0017 entrepreneurship module (roadmap, NOT Phase 1) | 20261205101509 | `20261205101509_0017_entrepreneurship_module.sql` (history name `0017_entrepreneurship_module`) | MCP apply_migration, 5 Dec, on Ecky's written instruction | `0017_verify.sql` Part A 11/11 (A10 label corrected to 4 foreign keys), Part B 56/56, rolled back; residue clean |
| 0018 indexes and hardening | 20261205105751 | `20261205105751_0018_indexes_and_hardening.sql` (history name `0018_indexes_and_hardening`) | MCP apply_migration, 5 Dec, on Ecky's approval | Catalog check: 17 indexes present, anon cannot execute `private.route_service_request()`, 2 touch triggers present, 4 FKs deliberately unindexed. Rolled-back check: a member submit_service_request succeeded after the revoke (trigger fired, row created, then rolled back; residue 0) |
| 0019 email verification codes (TDSP-owned; Supabase email confirmation off) | 20261205112949 | `20261205112949_0019_email_verification_codes.sql` (history name `0019_email_verification_codes`) | MCP apply_migration, 5 Dec, on Ecky's approval | Rolled-back DEV checks: resend limit, wrong/right/reused code, functions service_role-only, unverified admin has no power and verified admin does, unverified reviewer refused. 0011/0012-0016/0017 fixtures patched to verified users; those full scripts NOT re-run after 0019 |
| 0020 email assets bucket | 20261207064310 | `20261207064310_0020_email_assets_bucket.sql` | migration channel (7 Dec, approved by Ecky) | 6 pictures uploaded; public GET 200 each. DEV only: PROD pending |
| **0009 baseline entitlements** | **not applied (deferred, D-9: jobs are Phase 2)** | `proposals/0009_baseline_member_entitlements_DEFERRED.sql` | moved OUT of `migrations/` on 5 Dec so a fresh-environment replay cannot run it by accident | n/a |

`0012_0016_verify.sql` results (DEV, 5 Dec): Part A 19/19; Part B 104/105 on the first run. The one failure was a wrong expected count inside the test (5 audit rows expected; the correct number is 4 because refused calls log nothing), corrected in the file and re-run on its own, 9/9. All tests roll back; after them every new table holds 0 rows, the documents bucket 0 objects, `auth.users` 5, `staff_permissions` 2, `user_roles` 0, and no test audit rows remain.

**Full re-run, 5 Dec 2026 (post-migration verification):** the whole of `0012_0016_verify.sql` Part B was re-run from the beginning on DEV, unchanged except that the final message also prints the step count. Result: **104 steps, 0 failures**, transaction rolled back. (The earlier "104/105" counted differently from the number of steps the script contains; the script has 104 steps, and the one earlier failure, the audit-row count, is now correct in the saved file.) Residue check afterwards: `auth.users` 5, `staff_permissions` 2 (both pre-existing `admission.record` rows, one revoked, granted 2 Dec, i.e. before 0011), `user_roles` 0, every new table 0 rows, `documents` bucket 0 objects, 0 provider/report audit rows, no `TDSP/900x` fixture memberships.

Applied SQL equals the files except that comments and the `begin;`/`commit;` lines were not sent (the MCP tool wraps each migration in its own transaction).

Decisions applied: D-5 marketplace for active members and staff only; D-7 no submission rate limits (0011 replaced the 0007 function); D-8 all six request types open to active members; D-9 0009 deferred; 0012 reduced to the two tables and no personal data; 0015 reuses the existing `documents.manage` key; the audit-log reader and `audit.view` were dropped from 0016 (not in the approved Phase 1 list).

`user_roles` is still empty: **nobody holds super_admin, admin or staff**; the first super admin must be created by the project owner in the SQL Editor (see the end of the 0008b file). Reference data (regions, districts, value chains, departments, provider and document categories) is empty until TDSP supplies approved lists; request routing stays unset until then.

## Permission keys added since 0008b
`businesses.review` (0017, granted to nobody). `reference.manage` (0011), `providers.manage` (0013), `marketplace.manage` (0014), `dashboard.view` and `reports.export` (0016). None is granted to anyone. `documents.manage` already existed and is used by 0015.

## Replay order for a fresh environment (file-name order)
0001, 0004, 0003, 0002, 0010, 0005, 0006, 0007, 0008a, 0008b, 0011, 0012, 0013, 0014, 0015, 0016, 0017, 0018, 0019, 0020. Every file sorts after the files it depends on. 0009 is not in the folder.

## PROD (`goecvgmblykwdwlmpbxu`)
Set up on 7 Dec 2026 through the `supabase-prod` MCP, approved by Ecky. The project was empty before (no history, tables, users or buckets).
- Applied, one at a time: 0001, 0004, 0003, 0002, 0010, 0005, 0006, 0007, 0008a, 0008b, 0011, 0012, 0013, 0014, 0015, 0016, 0017, 0019, 0020. PROD history versions differ from the file names (assigned by the MCP); names match.
- **0018 is NOT applied yet**: its two `drop trigger if exists` lines need a confirmation that expired. It adds 17 indexes, 2 triggers and one revoke.
- 0004 was applied WITHOUT its three sample projects (the repository file is unchanged).
- Check against DEV (comments and whitespace ignored in function bodies): functions, columns, constraints, policies, RLS flags, table and column grants, buckets, enum, permission and entitlement rows are identical. The only differences are what 0018 adds.
- 0 users, 0 projects. Nobody holds any role. "Confirm email" must be switched off in the PROD Dashboard (not checkable here). Email pictures are not uploaded to PROD yet.

## Fingerprint record (`verification/schema_fingerprint.sql`)
| Date | Project | Objects | ALL hash | Note |
|---|---|---|---|---|
| 5 Dec 2026 | DEV | 1023 | `08de11960826b85d5bac84203d55277c` | Two identical runs, taken after 0016 (pg 170012). Supersedes the earlier 526-object baseline, taken before 0006. Per-kind counts: table 34, column 292, constraint 218, index 75, policy 40, function 72, trigger 20, grant_table 18, grant_column 174, grant_function 65, bucket 3, extension 5, enum 1, schema_usage 6 |

- `0021_agents` (file `20261207205439_0021_agents.sql`): APPLIED to DEV 7 Dec 2026 on Ecky's approval; NOT applied to PROD. Verified: all 27 function bodies match the file, grants and RLS as intended, rule tests passed in a rolled-back block, phone-only account creation works (synthetic account removed). `agents.manage` granted to Ecky's DEV admin account.

- `0022_membership_payment_receipts` (file `20261208144408_0022_membership_payment_receipts.sql`): APPLIED to DEV 8 Dec 2026 on Ecky's approval; NOT applied to PROD. `payments.verify` granted to the DEV admin. Rule tests passed in a rolled-back DEV script (bad date, foreign path, second receipt, applicant verify/open/read refused, approval blocked until verified, audit rows written).

- `0023_membership_fees_and_renewal` (file `20261209100000_0023_membership_fees_and_renewal.sql`): APPLIED to DEV 9 Dec 2026 on Ecky's approval; NOT applied to PROD (PROD ledger still ends at 0020). Two-stage model: TSh 10,000 joining fee once (a unique index allows one non-rejected joining payment per person), then a package (Kawaida 20,000/yr or 2,000/mo; Hai 50,000 or 5,000; Premium 100,000 or 10,000) chosen with Pay Now or Pay Later (`memberships.selected_*`, no payment record). New state `free` (approved member, no active package, or package ended after the 3-day grace); free members may use notifications only, every other member function still needs `active`. Verified on DEV: all objects present, 3 existing members unchanged, and 31 rule checks passed in a rolled-back script (joining-fee-only approval gives a free member with a number; no benefits before verification; pay later creates no payment; change blocked while a receipt is under review; renewal on day 3 of grace continues from the old end date; day 4 drops to free, number and history kept; renewal after lapse restores the package; joining fee recorded once; no amount argument; staff queue and own-payment refusal; anonymous cannot call). Recovery: forward-only, a later migration restoring the old `membership_state`, `member_access`, payment and notification function bodies; the added columns are harmless if left.

- `0024_recover_membership_fees_and_renewal` (file `20261209120000_0024_recover_membership_fees_and_renewal.sql`): PREPARED, NOT APPLIED anywhere (9 Dec 2026). Forward-only recovery for 0023: restores the 12 replaced functions verbatim from 0005/0006/0021/0022, drops 0023's new functions and its two unique indexes, restores `membership_payments_one_live` only if the data allows, and keeps every table, column and row (nothing is destroyed). Verified on DEV as a rolled-back transaction: it ran without error; afterwards no 0023 function or index remained, the old 4-argument `submit_membership_payment` existed once with `authenticated` allowed and `anon` refused, the 3 existing members were all `active` and none `free`, and the 7 fee rows were kept. DEV was then confirmed unchanged (0023 objects still present). Apply only with Ecky's approval.


- **PRODUCTION, 9 Dec 2026** (project `goecvgmblykwdwlmpbxu`, applied through the Supabase MCP on Ecky's written instruction, one at a time, each checked afterwards): `0018_indexes_and_hardening`, `0021_agents`, `0022_membership_payment_receipts` and `0023_membership_fees_and_renewal` are now in the PROD ledger. Checked after 0023: 7 fee rows with RLS on and no client grants; new columns present; indexes `membership_payments_joining_once` and `membership_payments_one_waiting` present, `..._one_live` gone; the two new check constraints exist as NOT VALID (only enforced for new rows); one `submit_membership_payment` overload; anon cannot execute the member and staff functions; PROD rows unchanged (1 auth user, 0 memberships, 0 applications, 0 payments); 115 functions with the same comment-stripped body hash as DEV; columns, indexes, policies and buckets hashes identical to DEV. `0024` was NOT applied to PROD. PROD `membership_settings.minimum_age_years` is still unset and PROD has no staff or admin.
- `0025_admin_monitoring_summary` (file `20261209130000_0025_admin_monitoring_summary.sql`): APPLIED to DEV and to PROD on 9 Dec 2026 (additive: one read-only function, admin only). Verified on both: anon cannot execute, a non-admin is refused; PROD rows unchanged (the admin success path is tested on DEV only, PROD has no admin yet).

- `0026_applicant_id_document` (file `20261210100000_0026_applicant_id_document.sql`): PREPARED, NOT APPLIED anywhere (10 Dec 2026). Additive: four columns on `applicant_private_details` (`id_document_path`, `_uploaded_at`, `_content_type`, `_size_bytes`), the functions `register_my_id_document`, `get_my_id_document_status`, `admin_get_applicant_id_document` and `private.id_document_is_registered`, the private bucket `applicant-id-documents` (5 MB; JPEG, PNG or PDF) and two storage policies (own-folder insert; read only with `applicant_private.view` and only for a registered file; every admin open is audited). No existing function, table or policy is changed; `submit_membership_application` is not changed, so the database does not yet require the document. Apply to DEV first, only with Ecky's approval, then verify and test; PROD afterwards.
