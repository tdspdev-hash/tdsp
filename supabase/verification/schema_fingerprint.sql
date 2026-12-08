-- schema_fingerprint.sql  -- READ-ONLY. PREPARED, NOT YET APPROVED FOR ROUTINE USE.
--
-- Purpose: prove that TDSP-DEV and TDSP-PROD have the same STRUCTURE (never data). Run the same script on both
-- projects and compare the output. Any difference in a summary hash means the schemas have drifted.
--
-- Safety: one SELECT statement only. It reads catalogs (pg_catalog, information_schema, storage.buckets). It reads no
-- table data, no auth users, no secrets, and writes nothing. Do not add statements that change anything.
-- It reports object definitions (names, types, policy expressions, function-body hashes), never row contents.
--
-- How to use (each run is one SELECT):
--   1. Summary (default, as written below): one row per object kind plus an ALL row. Compare ALL on both projects.
--      If ALL matches, the structures are identical (for the kinds covered below).
--   2. If ALL differs, compare the per-kind rows to find the kind, then replace the final SELECT with the DETAIL
--      variant at the bottom (commented) and diff the two outputs.
--
-- Covered: tables/views and RLS flags, columns, constraints, indexes, policies (public + storage), functions (body hash,
-- SECURITY DEFINER flag, search_path setting), triggers (public/private tables and auth.users), enums, grants to
-- anon/authenticated/PUBLIC (tables, columns, functions), schema usage, storage buckets (id, public, size, MIME list),
-- extension names.
-- NOT covered (outside SQL catalogs; compare by hand in the Dashboard): Auth settings (providers, email templates,
-- redirect URLs, rate limits), project API settings, Storage global limits, network restrictions.
-- Function bodies are hashed with md5 of pg_get_functiondef; a reformatted but equivalent function will differ, which is
-- the intended behaviour (migrations are the only way to change a function).
-- Postgres major version is reported separately in the ALL row label so a version difference is visible, not hidden.

with fp(k, o, d) as (
  -- tables, views, RLS
  select 'table', n.nspname||'.'||c.relname,
         c.relkind::text||'|rls='||c.relrowsecurity::text||'|force='||c.relforcerowsecurity::text
  from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname in ('public','private') and c.relkind in ('r','p','v','m')
  union all
  -- views: definition
  select 'view_def', n.nspname||'.'||c.relname, md5(pg_get_viewdef(c.oid))
  from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname in ('public','private') and c.relkind in ('v','m')
  union all
  -- columns
  select 'column', c.table_schema||'.'||c.table_name||'.'||c.column_name,
         concat_ws('|', c.data_type, c.udt_name, c.is_nullable, coalesce(c.column_default,''),
                   coalesce(c.character_maximum_length::text,''), c.is_identity, coalesce(c.identity_generation,''))
  from information_schema.columns c
  where c.table_schema in ('public','private')
  union all
  -- constraints (PK, FK, UNIQUE, CHECK, EXCLUDE)
  select 'constraint', con.conrelid::regclass::text||'.'||con.conname, pg_get_constraintdef(con.oid)
  from pg_constraint con
  where con.connamespace in ('public'::regnamespace, 'private'::regnamespace)
  union all
  -- indexes
  select 'index', i.schemaname||'.'||i.tablename||'.'||i.indexname, i.indexdef
  from pg_indexes i
  where i.schemaname in ('public','private')
  union all
  -- policies (public tables and storage.objects)
  select 'policy', p.schemaname||'.'||p.tablename||'.'||p.policyname,
         concat_ws('|', p.permissive, p.roles::text, p.cmd, coalesce(p.qual,''), coalesce(p.with_check,''))
  from pg_policies p
  where p.schemaname in ('public','private','storage')
  union all
  -- functions (exclude extension-owned)
  select 'function', p.oid::regprocedure::text,
         concat_ws('|', 'definer='||p.prosecdef::text, coalesce(p.proconfig::text,''), md5(pg_get_functiondef(p.oid)))
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname in ('public','private') and p.prokind in ('f','p')
    and not exists (select 1 from pg_depend d where d.objid=p.oid and d.deptype='e')
  union all
  -- triggers on public/private tables and on auth.users (sign-up trigger)
  select 'trigger', t.tgrelid::regclass::text||'.'||t.tgname, md5(pg_get_triggerdef(t.oid))
  from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace
  where not t.tgisinternal and (n.nspname in ('public','private') or t.tgrelid='auth.users'::regclass)
  union all
  -- enums
  select 'enum', n.nspname||'.'||ty.typname,
         (select string_agg(e.enumlabel, ',' order by e.enumsortorder) from pg_enum e where e.enumtypid=ty.oid)
  from pg_type ty join pg_namespace n on n.oid=ty.typnamespace
  where ty.typtype='e' and n.nspname in ('public','private')
  union all
  -- table-level grants to the API roles
  select 'grant_table', g.table_schema||'.'||g.table_name||'.'||g.grantee, string_agg(g.privilege_type, ',' order by g.privilege_type)
  from information_schema.role_table_grants g
  where g.table_schema in ('public','private') and g.grantee in ('anon','authenticated','PUBLIC')
  group by g.table_schema, g.table_name, g.grantee
  union all
  -- column-level grants to the API roles (avatar_path style grants)
  select 'grant_column', g.table_schema||'.'||g.table_name||'.'||g.column_name||'.'||g.grantee, string_agg(g.privilege_type, ',' order by g.privilege_type)
  from information_schema.column_privileges g
  where g.table_schema in ('public','private') and g.grantee in ('anon','authenticated','PUBLIC')
  group by g.table_schema, g.table_name, g.column_name, g.grantee
  union all
  -- function execute grants to the API roles
  select 'grant_function', r.routine_schema||'.'||r.routine_name||'('||r.specific_name||').'||r.grantee, string_agg(r.privilege_type, ',' order by r.privilege_type)
  from information_schema.routine_privileges r
  where r.routine_schema in ('public','private') and r.grantee in ('anon','authenticated','PUBLIC')
  group by r.routine_schema, r.routine_name, r.specific_name, r.grantee
  union all
  -- schema usage
  select 'schema_usage', s.nspname||'.'||r.rolname, has_schema_privilege(r.rolname, s.nspname, 'USAGE')::text
  from pg_namespace s cross join pg_roles r
  where s.nspname in ('public','private','storage') and r.rolname in ('anon','authenticated')
  union all
  -- storage bucket settings (configuration only, never object names)
  select 'bucket', b.id, concat_ws('|', 'public='||b.public::text, coalesce(b.file_size_limit::text,''), coalesce(b.allowed_mime_types::text,''))
  from storage.buckets b
  union all
  -- extension names (versions can legitimately differ)
  select 'extension', e.extname, ''
  from pg_extension e
)
-- SUMMARY (default)
select k as kind, count(*) as objects, md5(string_agg(o||'='||d, E'\n' order by o)) as hash
from fp group by k
union all
select 'ALL (pg '||current_setting('server_version_num')||')', count(*), md5(string_agg(k||':'||o||'='||d, E'\n' order by k, o))
from fp
order by 1;

-- DETAIL variant: replace the SUMMARY select above with this one, run on both projects, then diff the outputs.
--   select k as kind, o as object, md5(d) as definition_hash from fp order by k, o;
