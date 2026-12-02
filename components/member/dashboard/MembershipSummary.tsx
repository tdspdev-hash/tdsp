import { CalendarCheck, CalendarDays, IdCard, Star } from "lucide-react";
import { formatDate } from "@/components/member/MembershipDetails";
import type { MembershipState } from "@/lib/data/membership";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import styles from "./Dashboard.module.css";

type Props = {
  lang: Locale;
  membership: Extract<MembershipState, { kind: "active" }>;
  dict: Dictionary["portal"];
};

/** Category badge plus the member's number and dates. A value TDSP has not recorded says so; nothing is invented. */
export function MembershipSummary({ lang, membership, dict }: Props) {
  const missing = <span className={styles.missing}>{dict.notRecorded}</span>;
  const facts = [
    { Icon: IdCard, value: membership.memberNumber || null, label: dict.fields.number, keep: true },
    { Icon: CalendarDays, value: membership.appliedAt ? formatDate(lang, membership.appliedAt) : null, label: dict.fields.applied, keep: false },
    { Icon: CalendarCheck, value: membership.approvedAt ? formatDate(lang, membership.approvedAt) : null, label: dict.fields.approved, keep: false },
  ];
  return (
    <section className={styles.summary} aria-label={dict.dash.summaryLabel}>
      <div className={styles.badge}>
        <span className={styles.star} aria-hidden="true"><Star size={30} fill="currentColor" /></span>
        <div>
          <strong>{membership.category ? dict.dash.categoryNames[membership.category] : missing}</strong>
          <small>{dict.dash.categoryLabel}</small>
        </div>
      </div>
      <dl className={styles.facts}>
        {facts.map(({ Icon, value, label, keep }) => (
          <div key={label}>
            <Icon size={22} aria-hidden="true" />
            <dd data-keep={keep ? "" : undefined}>{value || missing}</dd>
            <dt>{label}</dt>
          </div>
        ))}
      </dl>
    </section>
  );
}
