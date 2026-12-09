"use client";

import { useEffect, useState } from "react";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { createClient } from "@/lib/supabase/client";
import { PaymentReview } from "./PaymentReview";
import styles from "./Staff.module.css";

type Dict = Dictionary["staff"]["membership"]["payment"];
type Item = { id: string; application_id: string; full_name: string | null; member_number: string | null; amount_tzs: number; plan: "yearly" | "monthly" | null; category: "kawaida" | "hai" | "premium" | null; joining_tzs: number; paid_on: string };

/**
 * Every receipt waiting for a decision: joining fees and package payments, each reviewed on its own. Renewals from
 * existing members appear here too (they have no application in review). The database checks the permission.
 */
export function PaymentQueue({ dict: d }: { dict: Dict }) {
  const [items, setItems] = useState<Item[] | "error" | "loading">("loading");
  const [open, setOpen] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let live = true;
    createClient().rpc("staff_pending_payments").then(({ data, error }) => {
      if (live) setItems(error ? "error" : ((data as Item[] | null) ?? []));
    });
    return () => { live = false; };
  }, [version]);

  if (items === "loading") return null;
  if (items === "error") return <p role="alert">{d.queueLoadError}</p>;
  return (
    <section className={styles.section} aria-label={d.queueTitle} data-testid="payment-queue">
      <h2>{d.queueTitle}</h2>
      {items.length === 0 && <p>{d.queueNone}</p>}
      {items.map((p) => (
        <div key={p.id} className={styles.form}>
          <dl>
            <dt>{d.person}</dt><dd>{p.full_name ?? "-"}</dd>
            <dt>{d.number}</dt><dd>{p.member_number ?? d.noNumber}</dd>
            <dt>{d.kind}</dt><dd><strong>{p.plan ? `${d.kinds.package}: ${p.category ? d.cats[p.category] : ""}, ${d.cycles[p.plan]}` : d.kinds.joining}</strong></dd>
            <dt>{d.amount}</dt><dd>{p.amount_tzs.toLocaleString("en-US")}</dd>
          </dl>
          <button type="button" className={styles.btn} onClick={() => { setOpen(open === p.id ? null : p.id); if (open === p.id) setVersion((v) => v + 1); }}>{open === p.id ? d.hide : d.review}</button>
          {open === p.id && <PaymentReview applicationId={p.application_id} dict={d} />}
        </div>
      ))}
    </section>
  );
}
