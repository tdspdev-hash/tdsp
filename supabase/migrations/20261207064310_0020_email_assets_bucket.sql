-- Public folder for the pictures of TDSP emails (header, footer, icons), so emails link to them instead of attaching them.
-- Public READ through the storage public URL; no storage.objects policy is added, so only the service role can write.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('email-assets', 'email-assets', true, 524288, array['image/jpeg','image/png'])
on conflict (id) do nothing;
