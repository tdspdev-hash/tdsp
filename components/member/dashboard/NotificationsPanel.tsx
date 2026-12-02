import Link from "next/link";
import { ArrowRight, Bell } from "lucide-react";
import { memberPath } from "@/components/member/sections";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import styles from "./Dashboard.module.css";

/** No notification source exists yet, so this is an honest empty state, never sample rows. */
export function NotificationsPanel({ lang, dict }: { lang: Locale; dict: Dictionary["portal"]["dash"] }) {
  return (
    <section className={styles.card} aria-labelledby="db-notes">
      <div className={styles.cardHead}>
        <h2 id="db-notes">{dict.notifications.title}</h2>
        <Link href={memberPath(lang, "notifications")}>
          {dict.notifications.viewAll} <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
      <p role="status" className={styles.empty}>
        <Bell size={22} aria-hidden="true" />
        {dict.notifications.empty}
      </p>
    </section>
  );
}
