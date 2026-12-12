import { Leaf } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import styles from "./Dashboard.module.css";

/** Greeting for the hour in Tanzania (EAT): morning before 12:00, afternoon before 17:00, evening after. */
export function greetingKey(now = new Date()): "morning" | "afternoon" | "evening" {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Africa/Dar_es_Salaam" }).format(now));
  return h < 12 ? "morning" : h < 17 ? "afternoon" : "evening";
}

/** `sub` and `pill` let the staff and agent dashboards reuse this banner; `pill={null}` hides the badge. */
type Props = { lang: Locale; name: string; dict: Dictionary["portal"]["dash"]; sub?: string; pill?: string | null };

/** Personal greeting with the member's own name and the active-membership indicator (the page only renders for ACTIVE members). */
export function Welcome({ name, dict, sub, pill }: Props) {
  return (
    <section className={styles.welcome} aria-labelledby="db-welcome">
      <div className={styles.welcomeText}>
        <p id="db-welcome" className={styles.greeting}>{dict.greeting[greetingKey()].replace("{name}", name)}</p>
        <p className={styles.welcomeSub}>{sub ?? dict.welcomeSub}</p>
      </div>
      {pill !== null && <span className={styles.activePill}><span className={styles.dot} aria-hidden="true" />{pill ?? dict.activeMember}</span>}
      <Leaf className={styles.leafA} size={120} strokeWidth={1} aria-hidden="true" />
      <Leaf className={styles.leafB} size={96} strokeWidth={1} aria-hidden="true" />
    </section>
  );
}
