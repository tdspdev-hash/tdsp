import Link from "next/link";
import { ClipboardList, GraduationCap, IdCard, Megaphone, Sprout, Store, type LucideIcon } from "lucide-react";
import type { MemberNotification, NotificationCategory } from "@/lib/data/notifications";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { MarkReadButton } from "./NotificationActions";
import styles from "./Member.module.css";

const ICONS: Record<NotificationCategory, LucideIcon> = {
  membership: IdCard,
  application: ClipboardList,
  training: GraduationCap,
  market: Store,
  service: Sprout,
  general: Megaphone,
};

const when = (lang: Locale, iso: string) =>
  new Intl.DateTimeFormat(lang === "sw" ? "sw-TZ" : "en-GB", { dateStyle: "long", timeStyle: "short", timeZone: "Africa/Dar_es_Salaam" }).format(new Date(iso));

type Props = { lang: Locale; items: MemberNotification[]; dict: Dictionary["portal"]["notifs"]; interactive?: boolean };

/** The member's own notifications. Server-rendered; only the mark-as-read buttons are client code. */
export function NotificationsList({ lang, items, dict, interactive = true }: Props) {
  return (
    <ul className={styles.notifs}>
      {items.map((n) => {
        const Icon = ICONS[n.category];
        const unread = n.readAt === null;
        return (
          <li key={n.id} data-unread={unread ? "" : undefined}>
            <Icon size={22} aria-hidden="true" className={styles.notifIcon} />
            <div className={styles.notifBody}>
              <p className={styles.notifTitle}>
                {n.title}
                {unread && <span className={styles.unreadTag}>{dict.unread}</span>}
              </p>
              {n.body && <p className={styles.notifText}>{n.body}</p>}
              <p className={styles.notifMeta}>
                <span>{dict.categories[n.category]}</span> · <time dateTime={n.createdAt}>{when(lang, n.createdAt)}</time>
              </p>
              {interactive && (unread || n.link) && (
                <p className={styles.notifActions}>
                  {n.link && <Link href={`/${lang}${n.link}`} className={styles.link}>{dict.open}</Link>}
                  {unread && <MarkReadButton id={n.id} label={dict.markRead} error={dict.saveError} />}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
