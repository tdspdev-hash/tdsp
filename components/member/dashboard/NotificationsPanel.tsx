import Link from "next/link";
import { ArrowRight, Bell } from "lucide-react";
import { NotificationsPreview } from "@/components/member/notifications/NotificationsPreview";
import type { MemberNotification, NotificationsState } from "@/lib/data/notifications";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import styles from "./Dashboard.module.css";

type Props = { base: string; lang: Locale; dict: Dictionary["portal"]["dash"]; notifs: Dictionary["portal"]["notifs"]; state: NotificationsState<MemberNotification[]> };

/** The latest real notifications. With none (or before the feature exists) it is an honest empty state, never sample rows. */
export function NotificationsPanel({ base, lang, dict, notifs, state }: Props) {
  const items = state.kind === "available" ? state.value.slice(0, 3) : [];
  return (
    <section className={`${styles.card} ${styles.panelN}`} aria-labelledby="db-notes">
      <div className={styles.cardHead}>
        <h2 id="db-notes">{dict.notifications.title}</h2>
        <Link href={`${base}/notifications`}>
          {dict.notifications.viewAll} <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
      {items.length > 0 ? (
        <NotificationsPreview lang={lang} items={items} dict={notifs} />
      ) : (
        <div role="status" className={styles.emptyBox}>
          <span className={styles.emptyArt} aria-hidden="true"><Bell size={64} strokeWidth={1.4} /></span>
          <p>{state.kind === "error" ? notifs.loadError : notifs.emptyTitle}</p>
        </div>
      )}
    </section>
  );
}
