import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { getPaymentMethods } from "@/lib/membership/payment-details";

type Labels = Dictionary["accountPage"]["member"]["payment"]["payTo"];

/** TDSP's account details, shown wherever someone is about to pay. `listClassName` is the caller's two-column list style. */
export function PayToDetails({ d, listClassName }: { d: Labels; listClassName: string }) {
  return (
    <section aria-label={d.title} data-testid="payment-details">
      <h4>{d.title}</h4>
      {getPaymentMethods().map((m) => (
        <dl key={m.kind} className={listClassName}>
          {m.rows.map((r) => (<span key={r.key} style={{ display: "contents" }}><dt>{d[r.key]}</dt><dd style={{ overflowWrap: "anywhere" }}>{r.value}</dd></span>))}
        </dl>
      ))}
    </section>
  );
}
