import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Bell } from "lucide-react";
import { MarkReadButton, RetryButton } from "@/components/member/NotificationActions";
import { NotificationsList } from "@/components/member/NotificationsList";
import styles from "@/components/member/Member.module.css";
import { memberPath } from "@/components/member/sections";
import { requireMember } from "@/lib/auth/member";
import { getMyNotificationCounts, getMyNotifications, PAGE_SIZE, type NotificationView } from "@/lib/data/notifications";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ view?: string; limit?: string; done?: string }> };

const VIEWS: NotificationView[] = ["all", "unread", "read"];

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).portal.notifs.title } : {};
}

/** The member's own in-app notifications. Real rows only: with none, or before migration 0006, it says so honestly. */
export default async function NotificationsPage({ params, searchParams }: Props) {
  const { lang } = await params;
  const q = await searchParams;
  if (!isLocale(lang)) notFound();
  const { membership } = await requireMember(lang);
  if (membership.kind !== "active") return null;

  const view: NotificationView = VIEWS.find((v) => v === q.view) ?? "all";
  const limit = Math.min(Math.max(Number.parseInt(q.limit ?? "", 10) || PAGE_SIZE, PAGE_SIZE), 50);
  const n = getDictionary(lang).portal.notifs;
  const [counts, list] = await Promise.all([getMyNotificationCounts(), getMyNotifications(view, limit)]);
  const base = memberPath(lang, "notifications");
  const tabHref = (v: NotificationView) => (v === "all" ? base : `${base}?view=${v}`);

  return (
    <>
      <h1>{n.title}</h1>
      <section className={styles.card} aria-labelledby="nt-list">
        <div className={styles.notifsHead}>
          <h2 id="nt-list">{n.intro}</h2>
          {counts.kind === "available" && counts.value.unread > 0 && <MarkReadButton label={n.markAll} error={n.saveError} />}
        </div>

        {counts.kind === "available" && (
          <ul className={styles.notifStats} aria-label={n.title}>
            <li><strong data-testid="count-total">{counts.value.total}</strong><span>{n.stats.total}</span></li>
            <li><strong data-testid="count-unread">{counts.value.unread}</strong><span>{n.stats.unread}</span></li>
            <li><strong data-testid="count-read">{counts.value.total - counts.value.unread}</strong><span>{n.stats.read}</span></li>
          </ul>
        )}

        {(q.done === "one" || q.done === "all") && <p role="status" className={styles.muted}>{q.done === "all" ? n.markedAll : n.markedOne}</p>}

        {list.kind === "unavailable" && <p role="status" className={styles.muted}>{n.unavailable}</p>}
        {(list.kind === "error" || (list.kind === "available" && counts.kind === "error")) && (
          <div role="alert" className={styles.emptyBox}>
            <strong>{n.loadError}</strong>
            <RetryButton label={n.retry} />
          </div>
        )}

        {list.kind === "available" && counts.kind !== "error" && (
          <>
            <ul className={styles.tabs} aria-label={n.viewsLabel}>
              {VIEWS.map((v) => (
                <li key={v}>
                  <Link href={tabHref(v)} aria-current={v === view ? "page" : undefined}>{n.views[v]}</Link>
                </li>
              ))}
            </ul>
            {list.value.length === 0 ? (
              <div className={styles.emptyBox} role="status">
                <Bell size={32} aria-hidden="true" />
                <strong>{view === "all" ? n.emptyTitle : view === "unread" ? n.emptyUnread : n.emptyRead}</strong>
                {view === "all" && <p>{n.emptyText}</p>}
              </div>
            ) : (
              <NotificationsList lang={lang} items={list.value} dict={n} />
            )}
            {counts.kind === "available" && list.value.length >= limit && limit < 50 && (
              <p><Link href={`${base}?view=${view}&limit=${Math.min(limit + PAGE_SIZE, 50)}`} className={styles.link}>{n.loadMore}</Link></p>
            )}
          </>
        )}
      </section>
    </>
  );
}
