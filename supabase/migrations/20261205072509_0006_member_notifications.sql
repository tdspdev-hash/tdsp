-- TDSP 0006_member_notifications -- PREPARED, NOT APPLIED. Needs Ecky's review and TDSP's approval of the change request
-- (docs/MEMBER-NOTIFICATIONS-CHANGE-REQUEST.md). Depends on 0005 (private.membership_state), applied 2 Dec 2026.
--
-- What it adds: IN-APP notifications for an active member. Read and mark-as-read only.
--   * One table, member_notifications. RLS on, NO policies, NO grants: only the definer functions below touch it.
--   * A member can only ever read or mark their OWN rows (auth.uid()), and only while the membership is active.
--   * There is NO client path to create, edit or delete a notification. Staff create them in the SQL Editor for now
--     (example at the end). A staff-facing create function needs its own permission (a later change request).
-- NOT built: SMS, email, push (excluded from Phase 1), per-category targeting, scheduling, attachments.
-- Nothing here invents a notification. The table starts empty.

begin;

create table public.member_notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  category   text not null default 'general'
             check (category in ('membership', 'application', 'training', 'market', 'service', 'general')),
  title      text not null check (char_length(btrim(title)) between 1 and 200),
  body       text check (body is null or char_length(body) <= 1000),
  link       text check (link is null or (link ~ '^/[^/\\]' and char_length(link) <= 300)),   -- internal route only, never an external URL
  created_at timestamptz not null default now(),
  read_at    timestamptz,
  created_by uuid                       -- plain uuid, no FK: history survives account removal
);
create index member_notifications_user_created on public.member_notifications (user_id, created_at desc);
alter table public.member_notifications enable row level security;
revoke all on public.member_notifications from public, anon, authenticated;

-- The caller's own notifications, newest first. p_filter: 'all' (default), 'unread' or 'read'. Active members only.
create function public.get_my_notifications(p_filter text default 'all', p_limit integer default 20, p_offset integer default 0)
returns table (id uuid, category text, title text, body text, link text, created_at timestamptz, read_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from private.membership_state(auth.uid()) s where s.status = 'active') then
    raise exception 'not_a_member' using errcode = '42501';
  end if;
  return query
    select n.id, n.category, n.title, n.body, n.link, n.created_at, n.read_at
    from public.member_notifications n
    where n.user_id = auth.uid()
      and (coalesce(p_filter, 'all') = 'all'
           or (p_filter = 'unread' and n.read_at is null)
           or (p_filter = 'read' and n.read_at is not null))
    order by n.created_at desc, n.id
    limit least(greatest(coalesce(p_limit, 20), 1), 50) offset greatest(coalesce(p_offset, 0), 0);
end $$;

create function public.get_my_notification_counts()
returns table (total integer, unread integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from private.membership_state(auth.uid()) s where s.status = 'active') then
    raise exception 'not_a_member' using errcode = '42501';
  end if;
  return query select count(*)::integer, (count(*) filter (where n.read_at is null))::integer
    from public.member_notifications n where n.user_id = auth.uid();
end $$;

-- Marks ONE of the caller's own notifications as read. Someone else's id changes nothing.
create function public.mark_my_notification_read(p_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from private.membership_state(auth.uid()) s where s.status = 'active') then
    raise exception 'not_a_member' using errcode = '42501';
  end if;
  update public.member_notifications set read_at = now()
   where id = p_id and user_id = auth.uid() and read_at is null;
end $$;

create function public.mark_all_my_notifications_read()
returns integer
language plpgsql security definer set search_path = '' as $$
declare v_n integer;
begin
  if auth.uid() is null or not exists (select 1 from private.membership_state(auth.uid()) s where s.status = 'active') then
    raise exception 'not_a_member' using errcode = '42501';
  end if;
  update public.member_notifications set read_at = now() where user_id = auth.uid() and read_at is null;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

revoke all on function public.get_my_notifications(text, integer, integer), public.get_my_notification_counts(),
  public.mark_my_notification_read(uuid), public.mark_all_my_notifications_read() from public, anon, authenticated;
grant execute on function public.get_my_notifications(text, integer, integer), public.get_my_notification_counts(),
  public.mark_my_notification_read(uuid), public.mark_all_my_notifications_read() to authenticated;

commit;

-- Rollback (loses all notifications): drop the four functions (get_my_notifications, get_my_notification_counts, mark_my_notification_read, mark_all_my_notifications_read), then drop table public.member_notifications.
-- Creating a notification by hand (SQL Editor, staff only), for example:
--   insert into public.member_notifications (user_id, category, title, body, link, created_by)
--   values ('<auth user uuid>', 'general', '<short title>', '<optional text>', null, '<staff auth uuid>');
-- Never commit real ids or real notification text.
