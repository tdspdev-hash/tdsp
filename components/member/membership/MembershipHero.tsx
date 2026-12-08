import { Award, CalendarDays, CircleCheck, Layers } from "lucide-react";
import type { MembershipState } from "@/lib/data/membership";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { shortDate } from "./format";
import styles from "./Membership.module.css";

type Props = { lang: Locale; membership: Extract<MembershipState, { kind: "active" }>; dict: Dictionary["portal"] };

/** The overview card. Every value is the member's own record; a missing one shows a dash, never a made-up value. */
export function MembershipHero({ lang, membership, dict }: Props) {
  const p = dict.membershipPage;
  const category = membership.category ? dict.dash.categoryNames[membership.category] : null;
  const dash = <span aria-label={dict.notRecorded}>—</span>;
  const facts = [
    { Icon: Layers, label: p.fields.category, value: category ?? dash },
    { Icon: CalendarDays, label: p.fields.joined, value: membership.approvedAt ? shortDate(lang, membership.approvedAt) : dash },
    { Icon: CalendarDays, label: p.fields.expiry, value: membership.validUntil ? shortDate(lang, membership.validUntil) : dash },
  ];
  return (
    <section className={styles.hero} aria-label={dict.dash.summaryLabel}>
      <div className={styles.heroMain}>
        <span className={styles.emblem} aria-hidden="true"><Award size={44} strokeWidth={1.6} /></span>
        <div className={styles.heroText}>
          <div className={styles.heroTitleRow}>
            <h2>{category ? p.heroTitle.replace("{category}", category) : dict.nav.membership}</h2>
            <span className={styles.statusBadge}><CircleCheck size={16} aria-hidden="true" />{p.statusActive}</span>
          </div>
          <small>{p.fields.number}</small>
          <strong className={styles.number}>{membership.memberNumber || dash}</strong>
        </div>
      </div>
      <dl className={styles.heroFacts}>
        {facts.map(({ Icon, label, value }) => (
          <div key={label}>
            <Icon size={26} aria-hidden="true" />
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
