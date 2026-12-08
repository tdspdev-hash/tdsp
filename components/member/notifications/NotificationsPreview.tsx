import { ClipboardList, FileText, GraduationCap, Megaphone, Settings, Users, type LucideIcon } from "lucide-react";
import type { MemberNotification, NotificationCategory } from "@/lib/data/notifications";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import styles from "@/components/member/Member.module.css";

const ICONS: Record<NotificationCategory, LucideIcon> = { membership: FileText, application: ClipboardList, training: GraduationCap, market: Users, service: Settings, general: Megaphone };
const when = (lang: Locale, iso: string) =>
  new Intl.DateTimeFormat(lang === "sw" ? "sw-TZ" : "en-GB", { dateStyle: "long", timeStyle: "short", timeZone: "Africa/Dar_es_Salaam" }).format(new Date(iso));

/** A read-only list for the dashboard panel. The full, interactive inbox is NotificationsView. */
export function NotificationsPreview({ lang, items, dict }: { lang: Locale; items: MemberNotification[]; dict: Dictionary["portal"]["notifs"] }) {
  return (
    <ul className={styles.notifs}>
      {items.map((n) => {
        const Icon = ICONS[n.category];
        const unread = n.readAt === null;
        return (
          <li key={n.id} data-unread={unread ? "" : undefined}>
            <Icon size={22} aria-hidden="true" className={styles.notifIcon} />
            <div className={styles.notifBody}>
              <p className={styles.notifTitle}>{n.title}{unread && <span className={styles.unreadTag}>{dict.newTag}</span>}</p>
              {n.body && <p className={styles.notifText}>{n.body}</p>}
              <p className={styles.notifMeta}><span>{dict.categories[n.category]}</span> · <time dateTime={n.createdAt}>{when(lang, n.createdAt)}</time></p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
