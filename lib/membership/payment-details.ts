/**
 * Where members pay. The bank account is TDSP's official one, supplied by Ecky for publication on 26 Dec 2026; it is
 * public by nature (people about to pay must see it). Change it only on TDSP's written instruction.
 * Mobile money is shown only when all three variables are set (changing them needs a redeploy):
 *   NEXT_PUBLIC_PAY_MOBILE_NETWORK, NEXT_PUBLIC_PAY_MOBILE_NUMBER, NEXT_PUBLIC_PAY_MOBILE_NAME
 */
export type PaymentRow = { key: "bankName" | "branch" | "accountName" | "accountNumber" | "swiftCode" | "mobileNetwork" | "mobileNumber" | "mobileName"; value: string };
export type PaymentMethod = { kind: "bank" | "mobile"; rows: PaymentRow[] };

const clean = (v: string | undefined) => (v ?? "").trim();

const BANK: PaymentRow[] = [
  { key: "accountName", value: "TODAYS DEVELOPMENT AND SKILLS PROMOTION ORGANIZATION (TDSP)" },
  { key: "accountNumber", value: "3008211406285" },
  { key: "bankName", value: "EQUITY BANK" },
  { key: "branch", value: "MBAGALA" },
  { key: "swiftCode", value: "EQBLTZTZ" },
];

export function getPaymentMethods(): PaymentMethod[] {
  const mobile: PaymentRow[] = [
    { key: "mobileNetwork", value: clean(process.env.NEXT_PUBLIC_PAY_MOBILE_NETWORK) },
    { key: "mobileNumber", value: clean(process.env.NEXT_PUBLIC_PAY_MOBILE_NUMBER) },
    { key: "mobileName", value: clean(process.env.NEXT_PUBLIC_PAY_MOBILE_NAME) },
  ];
  const out: PaymentMethod[] = [{ kind: "bank", rows: BANK }];
  if (mobile.every((r) => r.value)) out.push({ kind: "mobile", rows: mobile });
  return out;
}
