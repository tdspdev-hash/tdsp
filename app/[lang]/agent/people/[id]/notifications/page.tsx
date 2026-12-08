import styles from "@/components/member/Member.module.css";
import { NotificationsPreview } from "@/components/member/notifications/NotificationsPreview";
import { personPage } from "@/lib/agent/page";

/** Read only: opening them here does not mark them read for the person. */
export default async function PersonNotificationsPage({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang, person, dict } = await personPage(params);
  return (
    <>
      <h1>{dict.portal.notifs.title}</h1>
      {person.notifications.length
        ? <NotificationsPreview lang={lang} items={person.notifications} dict={dict.portal.notifs} />
        : <p role="status" className={styles.muted}>{dict.agent.view.noNotifications}</p>}
    </>
  );
}
