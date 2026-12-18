import Link from "next/link";
import { ArrowRight } from "lucide-react";
import styles from "./StaffDashboard.module.css";

/** Title, optional one-line description and an optional "view all" link above a dashboard section. */
export function DashboardSectionHeader({ id, title, note, href, linkLabel }: { id: string; title: string; note?: string; href?: string; linkLabel?: string }) {
  return (
    <div className={styles.head}>
      <div><h2 id={id}>{title}</h2>{note && <p>{note}</p>}</div>
      {href && linkLabel && <Link href={href}>{linkLabel}<ArrowRight size={15} aria-hidden="true" /></Link>}
    </div>
  );
}

/** A white card with a section header, for lists and panels. */
export function DashboardCard({ id, title, note, href, linkLabel, children }: { id: string; title: string; note?: string; href?: string; linkLabel?: string; children: React.ReactNode }) {
  return (
    <section className={styles.card} aria-labelledby={id}>
      <DashboardSectionHeader id={id} title={title} note={note} href={href} linkLabel={linkLabel} />
      {children}
    </section>
  );
}
