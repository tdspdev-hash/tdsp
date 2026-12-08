"use client";

import { useWatch, useFormContext } from "react-hook-form";
import { Lock, Receipt, Upload } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { CATEGORY_TERMS, type MembershipCategoryKey } from "@/lib/membership/categories";
import type { RegisterValues } from "@/lib/validation/auth";
import styles from "./Join.module.css";
import { InfoNotice } from "./InfoNotice";
import { PendingChip } from "./StatusChip";

/**
 * Step 5: INACTIVE by design. Shows the chosen category and what is still to be confirmed. No amount,
 * no payment detail, no proof upload and no receipt exist here until TDSP approves them (D2-D4, D29, D30).
 */
export function FeesStep({ lang, dict }: { lang: Locale; dict: Pick<Dictionary, "join"> }) {
  const { control } = useFormContext<RegisterValues>();
  const category = useWatch({ control, name: "membershipCategory" }) as MembershipCategoryKey | "";
  const { fees, category: cat } = dict.join;
  const terms = category ? CATEGORY_TERMS[category] : null;
  return (
    <div className={styles.stack}>
      <InfoNotice tone="caution">{fees.notice}</InfoNotice>
      <dl className={styles.facts}>
        <dt>{fees.rows.category}</dt><dd><strong>{category ? cat.items[category] : "—"}</strong></dd>
        <dt>{fees.rows.fee}</dt><dd>{terms?.fee ? terms.fee[lang] : <PendingChip>{fees.tbc}</PendingChip>}</dd>
        <dt>{fees.rows.joining}</dt><dd><PendingChip>{fees.tbc}</PendingChip></dd>
        <dt>{fees.rows.total}</dt><dd><strong>—</strong></dd>
        <dt>{fees.rows.period}</dt><dd>{terms?.duration ? terms.duration[lang] : <PendingChip>{fees.tbc}</PendingChip>}</dd>
      </dl>
      <div className={styles.locked}><Lock size={22} aria-hidden="true" /><div><strong>{fees.instructionsTitle}</strong><p>{fees.instructionsText}</p></div></div>
      <div className={styles.locked}><Upload size={22} aria-hidden="true" /><div><strong>{fees.proofTitle}</strong><p>{fees.proofText}</p></div></div>
      <div className={styles.locked}><Receipt size={22} aria-hidden="true" /><div><strong>{fees.receiptTitle}</strong><p>{fees.receiptText}</p></div></div>
    </div>
  );
}
