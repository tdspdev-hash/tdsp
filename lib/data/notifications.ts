import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

import { NOTIFICATION_CATEGORIES, type MemberNotification, type NotificationCategory, type NotificationCounts, type NotificationView } from "@/lib/data/notifications-types";
export { FETCH_LIMIT } from "@/lib/data/notifications-types";
export type { MemberNotification, NotificationCategory, NotificationCounts, NotificationView };

/** "available" = the answer is real (it may be empty). "unavailable" = migration 0006 is not applied. "error" = unknown. */
export type NotificationsState<T> = { kind: "available"; value: T } | { kind: "unavailable" } | { kind: "error" };

/** The function is not there yet (migration 0006 not applied): not a failure, just no feature. */
const NOT_THERE = ["PGRST202", "PGRST205", "42883", "42P01"];
const failure = (code?: string): { kind: "unavailable" } | { kind: "error" } =>
  code && NOT_THERE.includes(code) ? { kind: "unavailable" } : { kind: "error" };

const isCategory = (v: string): v is NotificationCategory => (NOTIFICATION_CATEGORIES as readonly string[]).includes(v);
const safeLink = (v: string | null) => (v && /^\/[^/\\]/.test(v) ? v : null);

/** Total and unread for the signed-in member only (the database function uses auth.uid()). */
export const getMyNotificationCounts = cache(async (): Promise<NotificationsState<NotificationCounts>> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_my_notification_counts");
  if (error) return failure(error.code);
  const row = Array.isArray(data) ? data[0] : null;
  if (!row || typeof row.total !== "number" || typeof row.unread !== "number") return { kind: "error" };
  return { kind: "available", value: { total: row.total, unread: row.unread } };
});

/** One page of the member's own notifications, newest first. Nothing is invented: no rows means an empty list. */
export const getMyNotifications = cache(async (view: NotificationView, limit: number): Promise<NotificationsState<MemberNotification[]>> => {
  const supabase = await createClient();
  // One extra row tells the page whether "load more" is needed.
  const { data, error } = await supabase.rpc("get_my_notifications", { p_filter: view, p_limit: Math.min(limit, 50), p_offset: 0 });
  if (error) return failure(error.code);
  if (!Array.isArray(data)) return { kind: "error" };
  const items = data
    .filter((n) => isCategory(n.category))
    .map((n) => ({ id: n.id, category: n.category as NotificationCategory, title: n.title, body: n.body, link: safeLink(n.link), createdAt: n.created_at, readAt: n.read_at }));
  return { kind: "available", value: items };
});
