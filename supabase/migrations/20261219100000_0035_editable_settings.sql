-- 0035_editable_settings -- PROPOSED, NOT APPLIED. Written for review only. Nothing here has been executed on DEV or PROD.
--
-- What it adds (Settings page, "editable by the admin where it can be"):
--   1. organisation_settings: ONE row holding the organisation name (sw/en), short name, phones, official email, address and website.
--      RLS on, no policies, no grants. Read by a public function (public-safe fields only), written ONLY by staff_save_organisation_settings().
--   2. staff_notification_preferences: one row per staff member and event; each person edits ONLY their own, through two functions.
--   3. Permission 'settings.manage' (catalogue only; grants nothing). super_admin can always save.
-- NOT added: mail server, API keys, passwords or any secret (they stay in server environment settings and are never stored or shown here).
--   Membership fees/categories (a separate, approved module) and logo upload (needs its own storage rules) are out of scope.
--
-- Defaults: the single row is seeded from the values now written in code (siteConfig and the dictionary), so the site looks identical after applying.
-- Until the front end is switched to read get_organisation_settings(), nothing on the public site changes. That switch is a separate code change.
-- Does a saved preference send anything? NO. Preferences are only stored. The notification bell must read them in a later change.
-- Depends on: 0001 (private.log_audit, private.touch_updated_at, private.has_role), 0003/0019 (private.has_permission), 0008b (permissions catalogue).
-- Additive only. Nothing existing is altered or dropped. Rollback: drop the two tables and four functions and delete the permission row.

begin;

insert into public.permissions (key, area, description) values
  ('settings.manage', 'settings', 'Change the organisation name, contact details and website shown by the system')
on conflict (key) do nothing;

-- ============================================================================
-- 1. Organisation settings (exactly one row, id = true)
-- ============================================================================
create table public.organisation_settings (
  id            boolean primary key default true check (id),
  name_en       text not null check (char_length(btrim(name_en)) between 3 and 200),
  name_sw       text not null check (char_length(btrim(name_sw)) between 3 and 200),
  short_name    text not null check (char_length(btrim(short_name)) between 2 and 20),
  phone_primary text check (phone_primary is null or phone_primary ~ '^\+?[0-9 ]{9,18}$'),
  phone_second  text check (phone_second  is null or phone_second  ~ '^\+?[0-9 ]{9,18}$'),
  email         text check (email is null or (char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  address       text check (address is null or char_length(address) <= 300),
  website       text check (website is null or website ~ '^https://[^\s/]+$'),
  updated_at    timestamptz not null default now(),
  updated_by    uuid references auth.users (id)
);
alter table public.organisation_settings enable row level security;
revoke all on public.organisation_settings from public, anon, authenticated;
create trigger organisation_settings_touch before update on public.organisation_settings
  for each row execute function private.touch_updated_at();

-- Seed with today's values (copied from code; TDSP should confirm them).
insert into public.organisation_settings (id, name_en, name_sw, short_name, phone_primary, phone_second, email, website)
values (true, 'Today''s Development and Skills Promotion Organization', 'Today''s Development and Skills Promotion Organization', 'TDSP', '0689 671 666', '0784 573 600', 'tdsphq@gmail.com', 'https://www.tdspafrica.org');

-- Public-safe read: only these fields, nothing else about the row.
create function public.get_organisation_settings()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name_en', name_en, 'name_sw', name_sw, 'short_name', short_name, 'phone_primary', phone_primary,
    'phone_second', phone_second, 'email', email, 'address', address, 'website', website, 'updated_at', updated_at)
  from public.organisation_settings where id
$$;
revoke all on function public.get_organisation_settings() from public;
grant execute on function public.get_organisation_settings() to anon, authenticated;

create function public.staff_save_organisation_settings(
  p_name_en text, p_name_sw text, p_short_name text, p_phone_primary text, p_phone_second text, p_email text, p_address text, p_website text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not (private.has_role('super_admin') or private.has_permission('settings.manage')) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.organisation_settings set
    name_en = btrim(p_name_en), name_sw = btrim(p_name_sw), short_name = btrim(p_short_name),
    phone_primary = nullif(btrim(p_phone_primary), ''), phone_second = nullif(btrim(p_phone_second), ''),
    email = nullif(btrim(p_email), ''), address = nullif(btrim(p_address), ''), website = nullif(btrim(p_website), ''),
    updated_by = auth.uid()
  where id;
  -- Values are not copied into the log; only which fields exist is recorded. The table keeps the current values.
  perform private.log_audit('organisation_settings_saved', 'organisation_settings', null, jsonb_build_object('fields', 8));
end $$;
revoke all on function public.staff_save_organisation_settings(text, text, text, text, text, text, text, text) from public, anon;
grant execute on function public.staff_save_organisation_settings(text, text, text, text, text, text, text, text) to authenticated;

-- ============================================================================
-- 2. Staff notification preferences (each person sees and edits only their own)
-- ============================================================================
create table public.staff_notification_preferences (
  user_id    uuid not null references auth.users (id) on delete cascade,
  event_key  text not null check (event_key in ('new_application', 'payment_receipt', 'funding_payment', 'service_request', 'job_vacancy')),
  enabled    boolean not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, event_key)
);
alter table public.staff_notification_preferences enable row level security;
revoke all on public.staff_notification_preferences from public, anon, authenticated;

create function public.staff_get_my_notification_preferences()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.is_staff_or_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((select jsonb_object_agg(event_key, enabled) from public.staff_notification_preferences where user_id = auth.uid()), '{}'::jsonb);
end $$;
revoke all on function public.staff_get_my_notification_preferences() from public, anon;
grant execute on function public.staff_get_my_notification_preferences() to authenticated;

create function public.staff_set_my_notification_preference(p_event text, p_enabled boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.is_staff_or_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  insert into public.staff_notification_preferences (user_id, event_key, enabled) values (auth.uid(), p_event, coalesce(p_enabled, true))
  on conflict (user_id, event_key) do update set enabled = excluded.enabled, updated_at = now();
end $$;
revoke all on function public.staff_set_my_notification_preference(text, boolean) from public, anon;
grant execute on function public.staff_set_my_notification_preference(text, boolean) to authenticated;

commit;
-- Review checklist before applying: (a) DEV dry run first; (b) confirm seeded phones/email with TDSP; (c) decide who gets settings.manage (super_admin always can);
-- (d) after applying, the code change reads get_organisation_settings() on the Settings page, the public footer/contact and emails (separate, tested change).
