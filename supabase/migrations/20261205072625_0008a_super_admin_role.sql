-- 0008a (PREPARED, NOT APPLIED): add the super_admin system role. Run this ALONE and let it commit BEFORE 0008b
-- (a new enum value cannot be used in the transaction that adds it). Additive: no existing role, row or policy changes.
-- Grants nothing: no one holds the role until a TDSP-authorised person inserts it (see 0008b admin_grant_role).
alter type public.app_role add value if not exists 'super_admin';
