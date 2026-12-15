import { AlertCircle, Inbox, type LucideIcon } from "lucide-react";
import styles from "./StaffDashboard.module.css";

/** An honest "nothing here" or "could not load" message. `tone="error"` is for a failed data request (role=alert). */
export function DashboardEmptyState({ text, Icon, tone, alert }: { text: string; Icon?: LucideIcon; tone?: "error"; /** Announce it (a refusal rather than an empty list). */ alert?: boolean }) {
  const Glyph = Icon ?? (tone === "error" ? AlertCircle : Inbox);
  return <div className={styles.empty} data-tone={tone} role={tone === "error" || alert ? "alert" : undefined}><Glyph size={22} aria-hidden="true" /><span>{text}</span></div>;
}
