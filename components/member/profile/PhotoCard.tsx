import styles from "../Member.module.css";
import { ProfilePhoto } from "./ProfilePhoto";
import { getOwnAvatar } from "@/lib/data/avatar";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";

/** The signed-in person's own photo as a card, for dashboards without the member's profile summary (staff, agent). */
export async function PhotoCard({ userId, name, p }: { userId: string; name: string; p: Dictionary["portal"]["profilePage"] }) {
  const avatar = await getOwnAvatar(userId);
  return (
    <section className={styles.card} aria-label={p.photoTitle}>
      <h2>{p.photoTitle}</h2>
      <ProfilePhoto userId={userId} name={name} url={avatar?.url ?? null} path={avatar?.path ?? null} p={p} />
      <p>{p.avatarHint}</p>
    </section>
  );
}
