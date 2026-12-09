/**
 * Where members pay. TDSP's official bank / mobile-money details are NOT written in code: they come from environment
 * variables set once TDSP supplies them, so nothing is invented and nothing is shown until it is real.
 * All are plain text (they are meant to be seen by people who are about to pay, and are bundled into the page):
 *   NEXT_PUBLIC_PAY_BANK_NAME, NEXT_PUBLIC_PAY_ACCOUNT_NAME, NEXT_PUBLIC_PAY_ACCOUNT_NUMBER,
 *   NEXT_PUBLIC_PAY_MOBILE_NETWORK, NEXT_PUBLIC_PAY_MOBILE_NUMBER, NEXT_PUBLIC_PAY_MOBILE_NAME
 * A method is shown only when all of its fields are filled. Changing them needs a redeploy.
 */
export type PaymentRow = { key: "bankName" | "accountName" | "accountNumber" | "mobileNetwork" | "mobileNumber" | "mobileName"; value: string };
export type PaymentMethod = { kind: "bank" | "mobile"; rows: PaymentRow[] };

const clean = (v: string | undefined) => (v ?? "").trim();

export function getPaymentMethods(): PaymentMethod[] {
  const bank: PaymentRow[] = [
    { key: "bankName", value: clean(process.env.NEXT_PUBLIC_PAY_BANK_NAME) },
    { key: "accountName", value: clean(process.env.NEXT_PUBLIC_PAY_ACCOUNT_NAME) },
    { key: "accountNumber", value: clean(process.env.NEXT_PUBLIC_PAY_ACCOUNT_NUMBER) },
  ];
  const mobile: PaymentRow[] = [
    { key: "mobileNetwork", value: clean(process.env.NEXT_PUBLIC_PAY_MOBILE_NETWORK) },
    { key: "mobileNumber", value: clean(process.env.NEXT_PUBLIC_PAY_MOBILE_NUMBER) },
    { key: "mobileName", value: clean(process.env.NEXT_PUBLIC_PAY_MOBILE_NAME) },
  ];
  const out: PaymentMethod[] = [];
  if (bank.every((r) => r.value)) out.push({ kind: "bank", rows: bank });
  if (mobile.every((r) => r.value)) out.push({ kind: "mobile", rows: mobile });
  return out;
}
