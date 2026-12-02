import Link from "next/link";
import { ArrowRight, Bell } from "lucide-react";
import { NotificationsList } from "@/components/member/NotificationsList";
import { memberPath } from "@/components/member/sections";
import type { MemberNotification, NotificationsState } from "@/lib/data/notifications";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import styles from "./Dashboard.module.css";

type Props = { lang: Locale; dict: Dictionary["portal"]["dash"]; notifs: Dictionary["portal"]["notifs"]; state: NotificationsState<MemberNotification[]> };

/** The latest real notifications. With none (or before the feature exists) it is an honest empty state, never sample rows. */
export function NotificationsPanel({ lang, dict, notifs, state }: Props) {
  const items = state.kind === "available" ? state.value.slice(0, 3) : [];
  return (
    <section className={styles.card} aria-labelledby="db-notes">
      <div className={styles.cardHead}>
        <h2 id="db-notes">{dict.notifications.title}</h2>
        <Link href={memberPath(lang, "notifications")}>
          {dict.notifications.viewAll} <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
      {items.length > 0 ? (
        <NotificationsList lang={lang} items={items} dict={notifs} interactive={false} />
      ) : (
        <p role="status" className={styles.empty}>
          <Bell size={22} aria-hidden="true" />
          {state.kind === "error" ? notifs.loadError : notifs.emptyTitle}
        </p>
      )}
    </section>
  );
}
