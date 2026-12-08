import { AlertTriangle, CheckCircle2, Clock, FilePen, XCircle, type LucideIcon } from "lucide-react";
import type { VerificationStatus } from "@/lib/entrepreneurship/config";
import styles from "./Entrepreneurship.module.css";

const ICONS: Record<VerificationStatus, LucideIcon> = { draft: FilePen, submitted: Clock, under_review: Clock, verified: CheckCircle2, rejected: XCircle, requires_changes: AlertTriangle };

/** Verification status of a business. Colour is never the only signal: the icon and the translated label are always shown. */
export function VerificationBadge({ status, label }: { status: VerificationStatus; label: string }) {
  const Icon = ICONS[status];
  return <span className={`${styles.badge} ${styles[`badge_${status}`]}`} data-status={status}><Icon size={16} aria-hidden="true" />{label}</span>;
}
