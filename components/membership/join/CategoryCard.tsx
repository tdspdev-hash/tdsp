import type { ReactNode } from "react";
import { Check, CalendarDays, Coins, Crown, Leaf, Sprout, type LucideIcon } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { CATEGORY_TERMS, type MembershipCategoryKey } from "@/lib/membership/categories";
import styles from "./Join.module.css";

const ICONS: Record<MembershipCategoryKey, LucideIcon> = { kawaida: Sprout, hai: Leaf, premium: Crown };

type Props = {
  lang: Locale;
  category: MembershipCategoryKey;
  selected: boolean;
  dict: Dictionary["join"]["category"];
  /** The radio input (registered by the parent form). */
  input: ReactNode;
};

/**
 * One membership category card. Fee, duration and renewal show "to be confirmed" until TDSP approves
 * values in lib/membership/categories.ts; benefits are the paper-form wording (public display pending, D14).
 */
export function CategoryCard({ lang, category, selected, dict, input }: Props) {
  const terms = CATEGORY_TERMS[category];
  const Icon = ICONS[category];
  return (
    <label className={`${styles.cat} ${selected ? styles.catOn : ""}`}>
      {input}
      <span className={styles.catRadio} aria-hidden="true">{selected && <Check size={16} strokeWidth={3.4} />}</span>
      <span className={styles.catTop}>
        <span className={styles.catIcon}><Icon size={24} aria-hidden="true" /></span>
        <span>
          <strong className={styles.catName}>{dict.items[category]}</strong>
          <span className={styles.catKind}>{dict.requested}</span>
        </span>
      </span>
      {terms.benefits.length > 0 && (
        <ul className={styles.benefits}>
          {terms.benefits.map((x) => (
            <li key={x.sw}><Check size={16} strokeWidth={3} aria-hidden="true" /><span>{x[lang]}</span></li>
          ))}
        </ul>
      )}
      <span className={styles.terms}>
        <span><Coins size={16} aria-hidden="true" /><span><strong>{dict.fee}:</strong> {terms.fee?.[lang] ?? dict.feeTbc}</span></span>
        <span><CalendarDays size={16} aria-hidden="true" /><span><strong>{dict.duration}:</strong> {terms.duration?.[lang] ?? dict.durationTbc}</span></span>
        {terms.renewal && <span><CalendarDays size={16} aria-hidden="true" /><span><strong>{dict.renewal}:</strong> {terms.renewal[lang]}</span></span>}
      </span>
      <span className={styles.pick}><span className={styles.pickDot} aria-hidden="true" />{selected ? dict.selected : dict.select}</span>
    </label>
  );
}
