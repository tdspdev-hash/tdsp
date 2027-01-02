/**
 * Where members pay. The bank account is TDSP's official one, supplied by Ecky for publication on 26 Dec 2026; it is
 * public by nature (people about to pay must see it). Change it only on TDSP's written instruction.
 * Bank only: TDSP does not use mobile money (Ecky, 2 Jan 2027).
 */
export type PaymentRow = { key: "bankName" | "branch" | "accountName" | "accountNumber" | "swiftCode"; value: string };
export type PaymentMethod = { kind: "bank"; rows: PaymentRow[] };

const BANK: PaymentRow[] = [
  { key: "accountName", value: "TODAYS DEVELOPMENT AND SKILLS PROMOTION ORGANIZATION (TDSP)" },
  { key: "accountNumber", value: "3008211406285" },
  { key: "bankName", value: "EQUITY BANK" },
  { key: "branch", value: "MBAGALA" },
  { key: "swiftCode", value: "EQBLTZTZ" },
];

export function getPaymentMethods(): PaymentMethod[] {
  return [{ kind: "bank", rows: BANK }];
}
