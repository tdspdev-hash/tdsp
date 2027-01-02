import "server-only";
import type { PaymentReceipt } from "@/lib/data/receipt";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { siteConfig } from "@/lib/site-config";
import { textPdf } from "./text";

const COPY = {
  sw: { title: "Risiti ya Malipo", number: "Namba ya risiti", name: "Imepokelewa kutoka kwa", member: "Namba ya uanachama", reference: "Kumbukumbu ya muamala", paidOn: "Tarehe ya malipo", verifiedOn: "Tarehe ya uhakiki", joining: "Ada ya kujiunga", package: "Kifurushi cha uanachama", yearly: "kwa mwaka", monthly: "kwa mwezi", total: "Jumla iliyopokelewa", note: "Risiti hii imetolewa na mfumo baada ya TDSP kuhakiki malipo." },
  en: { title: "Payment Receipt", number: "Receipt number", name: "Received from", member: "Membership number", reference: "Transaction reference", paidOn: "Date paid", verifiedOn: "Date verified", joining: "Joining fee", package: "Membership package", yearly: "yearly", monthly: "monthly", total: "Total received", note: "Issued by the system after TDSP verified this payment." },
} as const;

export function receiptPdf(lang: Locale, r: PaymentReceipt): Buffer {
  const c = COPY[lang];
  const dict = getDictionary(lang);
  const day = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Dar_es_Salaam" }).format(new Date(iso));
  const tzs = (n: number) => `TSh ${n.toLocaleString("en-US")}`;
  const category = r.category ? dict.staff.membership.payment.cats[r.category] : "";
  const rows: string[] = [
    `${c.number}: ${r.number}`,
    `${c.name}: ${r.name}`,
    ...(r.memberNumber ? [`${c.member}: ${r.memberNumber}`] : []),
    `${c.reference}: ${r.reference}`,
    `${c.paidOn}: ${day(r.paidOn)}`,
    `${c.verifiedOn}: ${day(r.verifiedAt)}`,
    "",
    ...(r.joining > 0 ? [`${c.joining}: ${tzs(r.joining)}`] : []),
    ...(r.plan ? [`${c.package} (${category}, ${c[r.plan]}): ${tzs(r.amount - r.joining)}`] : []),
    `${c.total}: ${tzs(r.amount)}`,
  ];
  const lines: [number, number, string][] = rows.map((text, i) => [12, 690 - i * 22, text]);
  return textPdf([
    [12, 790, dict.meta.siteName],
    [9, 774, `${siteConfig.phones.map((p) => p.display).join(" | ")} | ${siteConfig.email}`],
    [18, 736, c.title],
    ...lines,
    [9, 690 - rows.length * 22 - 20, c.note],
  ]);
}
