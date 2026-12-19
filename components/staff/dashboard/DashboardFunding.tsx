import Link from "next/link";
import { Hourglass, Layers, Target } from "lucide-react";
import { DashboardCard } from "./DashboardSectionHeader";
import styles from "./StaffDashboard.module.css";

type Props = { id: string; title: string; href: string; linkLabel: string; collected: string; collectedLabel: string; neededNote: string; percent: number | null;
  waiting: { value: string; label: string }; remaining: { value: string; label: string }; projects: { value: number; label: string } };

/** Project funding as one card: the verified total with a progress bar, and the three supporting figures. Only verified money is in the total. */
export function DashboardFunding({ id, title, href, linkLabel, collected, collectedLabel, neededNote, percent, waiting, remaining, projects }: Props) {
  return (
    <DashboardCard id={id} title={title} href={href} linkLabel={linkLabel}>
      <div className={styles.fund}>
        <div className={styles.fundMain}>
          <strong>{collected}</strong>
          <span>{collectedLabel}</span>
          <small>{neededNote}</small>
          {percent !== null && (
            <div className={styles.fundBar}><span className={styles.fundTrack}><span style={{ width: `${percent}%` }} /></span><b>{percent}%</b></div>
          )}
        </div>
        <ul className={styles.fundSide}>
          <li><Hourglass size={20} aria-hidden="true" /><span><strong>{waiting.value}</strong><small>{waiting.label}</small></span></li>
          <li><Target size={20} aria-hidden="true" /><span><strong>{remaining.value}</strong><small>{remaining.label}</small></span></li>
          <li><Layers size={20} aria-hidden="true" /><span><strong>{projects.value}</strong><small>{projects.label}</small></span></li>
        </ul>
      </div>
      <Link href={href} className={styles.srOnly}>{linkLabel}</Link>
    </DashboardCard>
  );
}
