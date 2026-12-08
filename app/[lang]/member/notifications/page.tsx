import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Bell } from "lucide-react";
import { Breadcrumb } from "@/components/Breadcrumb";
import styles from "@/components/member/Member.module.css";
import { NotificationsView } from "@/components/member/notifications/NotificationsView";
import { RetryButton } from "@/components/member/notifications/RetryButton";
import pm from "@/components/member/Profile.module.css";
import { memberPath } from "@/components/member/sections";
import { requireMember } from "@/lib/auth/member";
import { FETCH_LIMIT, getMyNotificationCounts, getMyNotifications } from "@/lib/data/notifications";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { demoNotifications, demoNotificationsEnabled } from "@/lib/notifications/demo";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).portal.notifs.title } : {};
}

/**
 * The member's own in-app notifications. Real rows only (migration 0006, not applied yet): with none, or before the
 * migration, it says so honestly. Demo rows need an explicit non-production opt-in and are never saved anywhere.
 */
export default async function NotificationsPage({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { membership } = await requireMember(lang);
  if (membership.kind !== "active") return null;
  const d = getDictionary(lang).portal;
  const n = d.notifs;
  const crumb = (
    <div className={pm.crumb}>
      <Breadcrumb label={n.crumbLabel} items={[{ label: d.nav.dashboard, href: memberPath(lang, "dashboard") }, { label: d.nav.notifications }]} />
    </div>
  );

  if (demoNotificationsEnabled()) {
    const rows = demoNotifications(lang);
    return <>{crumb}<NotificationsView lang={lang} dict={n} rows={rows} serverTotal={rows.length} serverUnread={rows.filter((r) => r.readAt === null).length} demo title={n.title} /></>;
  }

  const [counts, list] = await Promise.all([getMyNotificationCounts(), getMyNotifications("all", FETCH_LIMIT)]);
  const failed = list.kind === "error" || (list.kind === "available" && counts.kind === "error");
  return (
    <>
      {crumb}
      {list.kind === "available" && counts.kind === "available" ? (
        <NotificationsView lang={lang} dict={n} rows={list.value} serverTotal={counts.value.total} serverUnread={counts.value.unread} demo={false} title={n.title} />
      ) : (
        <>
          <h1>{n.title}</h1>
          {list.kind === "unavailable" && <p role="status" className={styles.muted}>{n.unavailable}</p>}
          {failed && (
            <div role="alert" className={styles.emptyBox}>
              <Bell size={32} aria-hidden="true" />
              <strong>{n.loadError}</strong>
              <RetryButton label={n.retry} />
            </div>
          )}
        </>
      )}
    </>
  );
}
