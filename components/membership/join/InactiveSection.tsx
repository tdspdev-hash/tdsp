import { Lock, type LucideIcon } from "lucide-react";
import styles from "./Join.module.css";

/**
 * A field TDSP has not approved yet (date of birth, ID, photograph). It is shown so the applicant
 * knows it is coming, but nothing is asked, validated, sent or stored (see lib/membership/features.ts).
 */
export function InactiveSection({ Icon, label, note, badge }: { Icon: LucideIcon; label: string; note: string; badge: string }) {
  return (
    <div className={styles.inactive} aria-disabled="true">
      <Icon size={26} aria-hidden="true" />
      <div>
        <p className={styles.inactiveLabel}>{label}</p>
        <p className={styles.inactiveNote}>{note}</p>
      </div>
      <span className={styles.inactiveBadge}>
        <Lock size={13} aria-hidden="true" />
        {badge}
      </span>
    </div>
  );
}
