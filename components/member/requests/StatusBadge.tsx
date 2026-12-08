import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { groupOf, type RequestStatus } from "@/lib/service-requests/config";
import styles from "./Requests.module.css";

/** Green = completed, amber = still being handled, red = rejected. The label is the translated canonical status. */
export function StatusBadge({ status, label }: { status: RequestStatus; label: string }) {
  const g = groupOf(status);
  const Icon = g === "completed" ? CheckCircle2 : g === "rejected" ? XCircle : Clock;
  return (
    <span className={`${styles.badge} ${styles[`badge_${g}`]}`} data-status={status}>
      <Icon size={16} aria-hidden="true" />
      {label}
    </span>
  );
}
