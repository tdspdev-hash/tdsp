import { Clock } from "lucide-react";
import styles from "./Join.module.css";

/** "To be confirmed by TDSP" marker used wherever a fee, duration or renewal rule is not approved yet. */
export function PendingChip({ children }: { children: string }) {
  return (
    <span className={styles.pending}>
      <Clock size={14} strokeWidth={2.4} aria-hidden="true" />
      {children}
    </span>
  );
}
