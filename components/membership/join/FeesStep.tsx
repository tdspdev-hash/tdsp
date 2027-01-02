"use client";

import { useWatch, useFormContext } from "react-hook-form";
import { Lock, Receipt, Upload } from "lucide-react";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import type { MembershipCategoryKey } from "@/lib/membership/categories";
import { PACKAGE_FEES_TZS, joiningFeeFor, tsh, type Plan } from "@/lib/membership/fees";
import { RECEIPT_TYPES, type ReceiptDraft } from "@/lib/membership/payment";
import { Alert } from "@/components/forms/Alert";
import type { RegisterValues } from "@/lib/validation/auth";
import styles from "./Join.module.css";
import { PayToDetails } from "../PayToDetails";
import { InfoNotice } from "./InfoNotice";
import account from "../../account/MemberArea.module.css";

type Props = {
  dict: Pick<Dictionary, "join" | "accountPage">;
  plan: Plan; onPlan: (plan: Plan) => void;
  receipt: ReceiptDraft; onReceipt: (receipt: ReceiptDraft) => void;
  error: "fields" | "file" | null;
};

/**
 * Step 5: the joining fee and the chosen package, paid together with ONE receipt that staff check when they approve the
 * application. The receipt may be left blank and sent later from the account page. The amounts shown here are repeated by
 * the database, which is the authority.
 */
export function FeesStep({ dict, plan, onPlan, receipt, onReceipt, error }: Props) {
  const { control } = useFormContext<RegisterValues>();
  const category = useWatch({ control, name: "membershipCategory" }) as MembershipCategoryKey | "";
  const joining = joiningFeeFor(useWatch({ control, name: "applicantType" }));
  const { fees, category: cat } = dict.join;
  const p = dict.accountPage.member.payment;
  const f = dict.accountPage.member.free;
  const price = category ? PACKAGE_FEES_TZS[category][plan] : 0;
  return (
    <div className={styles.stack}>
      <InfoNotice tone="caution">{fees.notice}</InfoNotice>
      <div className={account.receiptForm}>
        <label>{p.cycleLabel}
          <select name="billingPlan" value={plan} onChange={(e) => onPlan(e.target.value as Plan)}>
            <option value="yearly">{f.yearly}</option>
            <option value="monthly">{f.monthly}</option>
          </select>
        </label>
      </div>
      <dl className={styles.facts}>
        <dt>{fees.rows.category}</dt><dd><strong>{category ? cat.items[category] : "—"}</strong></dd>
        <dt>{fees.rows.joining}</dt><dd><strong data-testid="join-joining-fee">{tsh(joining)}</strong></dd>
        <dt>{fees.rows.fee}</dt><dd><strong>{tsh(price)}</strong></dd>
        <dt>{fees.rows.total}</dt><dd><strong data-testid="join-total">{tsh(joining + price)}</strong></dd>
      </dl>
      <div className={styles.locked}><Lock size={22} aria-hidden="true" /><div><strong>{fees.instructionsTitle}</strong><p>{fees.instructionsText}</p></div></div>
      <PayToDetails d={p.payTo} listClassName={styles.facts} />
      <div className={styles.locked}><Upload size={22} aria-hidden="true" /><div><strong>{fees.proofTitle}</strong><p>{fees.proofText}</p></div></div>
      <div className={account.receiptForm}>
        <label>{p.reference}<input name="receiptReference" maxLength={60} autoComplete="off" value={receipt.reference} onChange={(e) => onReceipt({ ...receipt, reference: e.target.value })} /></label>
        <label>{p.paidOn}<input name="receiptPaidOn" type="date" value={receipt.paidOn} onChange={(e) => onReceipt({ ...receipt, paidOn: e.target.value })} /></label>
        <label>{p.file}<input name="receiptFile" type="file" accept={Object.keys(RECEIPT_TYPES).join(",")} onChange={(e) => onReceipt({ ...receipt, file: e.target.files?.[0] ?? null })} /></label>
        {error && <Alert kind="error">{p.errors[error]}</Alert>}
      </div>
      <div className={styles.locked}><Receipt size={22} aria-hidden="true" /><div><strong>{fees.receiptTitle}</strong><p>{fees.receiptText}</p></div></div>
    </div>
  );
}
