-- 0010_member_avatars.sql  -- PREPARED, NOT APPLIED.
-- Member profile photo ("avatar"), separate from the registration passport photo (applicant-photos, staff-only, untouched).
-- Apply through the Dashboard SQL Editor after review; then verify through the read-only MCP.
-- Additive only: one nullable column, one private bucket, four storage policies. No existing data or policy is changed.

-- 1. Where the member's avatar lives (object path inside the bucket: '<user id>/avatar.<ext>').
alter table public.profiles
  add column if not exists avatar_path text
  check (avatar_path is null or avatar_path ~ '^[0-9a-f-]{36}/avatar\.(jpg|png|webp)$');

comment on column public.profiles.avatar_path is 'Member-chosen profile photo path in the member-avatars bucket. Not the registration passport photo.';

-- Members update profiles through COLUMN-level grants (checked live 4 Dec 2026), so the new column needs its own grant.
-- The existing profiles_update_own policy (id = auth.uid()) already limits writes to the member's own row.
grant update (avatar_path) on public.profiles to authenticated;

-- 2. Private bucket: 2 MB, images only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('member-avatars', 'member-avatars', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- 3. Policies: a signed-in member can read, add, replace and delete only objects inside their own folder.
create policy member_avatars_select_own on storage.objects for select to authenticated
  using (bucket_id = 'member-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy member_avatars_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'member-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy member_avatars_update_own on storage.objects for update to authenticated
  using (bucket_id = 'member-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'member-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy member_avatars_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'member-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Staff access to avatars is intentionally NOT granted here; add only if TDSP asks.
-- Rollback (manual, only if needed): drop the four policies, delete the bucket's objects and bucket, then
-- alter table public.profiles drop column avatar_path;
