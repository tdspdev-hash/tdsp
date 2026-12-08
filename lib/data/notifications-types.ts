/** Notification types shared by server and client code. Holds no data. */
export const NOTIFICATION_CATEGORIES = ["membership", "application", "training", "market", "service", "general"] as const;
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];
export type NotificationView = "all" | "unread" | "read";
export type MemberNotification = {
  id: string;
  category: NotificationCategory;
  title: string;
  body: string | null;
  /** An internal route (starts with a single slash). Anything else is dropped. */
  link: string | null;
  createdAt: string;
  readAt: string | null;
};

export type NotificationCounts = { total: number; unread: number };


export const FETCH_LIMIT = 50; // the database function never returns more than 50 rows at once
