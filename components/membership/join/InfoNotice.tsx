import type { ReactNode } from "react";
import { Info, ShieldCheck, TriangleAlert, type LucideIcon } from "lucide-react";
import styles from "./Join.module.css";

const TONES: Record<"info" | "caution" | "safe", { cls: string; Icon: LucideIcon }> = {
  info: { cls: styles.noticeInfo, Icon: Info },
  caution: { cls: styles.noticeCaution, Icon: TriangleAlert },
  safe: { cls: styles.noticeSafe, Icon: ShieldCheck },
};

/** Reusable notice box (light blue info, soft yellow caution, light green reassurance). */
export function InfoNotice({ tone = "info", title, children }: { tone?: keyof typeof TONES; title?: string; children: ReactNode }) {
  const { cls, Icon } = TONES[tone];
  return (
    <div className={`${styles.notice} ${cls}`}>
      <Icon size={22} aria-hidden="true" />
      <p>
        {title && <strong>{title} </strong>}
        {children}
      </p>
    </div>
  );
}
