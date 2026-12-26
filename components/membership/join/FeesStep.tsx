"use client";

import { useWatch, useFormContext } from "react-hook-form";
import { Lock, Receipt, Upload } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import type { MembershipCategoryKey } from "@/lib/membership/categories";
import { joiningFeeFor, tsh } from "@/lib/membership/fees";
import type { RegisterValues } from "@/lib/validation/auth";
import styles from "./Join.module.css";
import { PayToDetails } from "../PayToDetails";
import { InfoNotice } from "./InfoNotice";
import { PendingChip } from "./StatusChip";

/**
 * Step 5: informational only (no inputs). Two stages: the one-time joining fee first (receipt uploaded on the account page after
 * sign-in, verified by a TDSP administrator), then a package chosen and paid separately after approval. TDSP's account is shown here
 * so the person knows where to pay.
 */
export function FeesStep({ dict }: { lang?: Locale; dict: Pick<Dictionary, "join" | "accountPage"> }) {
  const { control } = useFormContext<RegisterValues>();
  const category = useWatch({ control, name: "membershipCategory" }) as MembershipCategoryKey | "";
  const fee = joiningFeeFor(useWatch({ control, name: "applicantType" }));
  const { fees, category: cat } = dict.join;
  return (
    <div className={styles.stack}>
      <InfoNotice tone="caution">{fees.notice}</InfoNotice>
      <dl className={styles.facts}>
        <dt>{fees.rows.category}</dt><dd><strong>{category ? cat.items[category] : "—"}</strong></dd>
        <dt>{fees.rows.joining}</dt><dd><strong data-testid="join-joining-fee">{tsh(fee)}</strong></dd>
        <dt>{fees.rows.total}</dt><dd><strong>{tsh(fee)}</strong></dd>
        <dt>{fees.rows.fee}</dt><dd><PendingChip>{fees.tbc}</PendingChip></dd>
        <dt>{fees.rows.period}</dt><dd><PendingChip>{fees.tbc}</PendingChip></dd>
      </dl>
      <div className={styles.locked}><Lock size={22} aria-hidden="true" /><div><strong>{fees.instructionsTitle}</strong><p>{fees.instructionsText}</p></div></div>
      <PayToDetails d={dict.accountPage.member.payment.payTo} listClassName={styles.facts} />
      <div className={styles.locked}><Upload size={22} aria-hidden="true" /><div><strong>{fees.proofTitle}</strong><p>{fees.proofText}</p></div></div>
      <div className={styles.locked}><Receipt size={22} aria-hidden="true" /><div><strong>{fees.receiptTitle}</strong><p>{fees.receiptText}</p></div></div>
    </div>
  );
}
