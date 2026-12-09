"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Locale } from "@/lib/i18n/config";
import type { Fee, Plan } from "@/lib/membership/fees";
import { monthlyTotals, packageFee, tsh } from "@/lib/membership/fees";
import { MEMBERSHIP_CATEGORY_KEYS, type MembershipCategoryKey } from "@/lib/membership/categories";
import type { OwnPayment } from "@/lib/data/payment";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { PACKAGE_BENEFITS } from "@/lib/membership/benefits";
import { selectPackage, type SelectError } from "@/lib/membership/payment";
import { Alert } from "../forms/Alert";
import { PaymentCard } from "./PaymentCard";
import lg from "./LoginContent.module.css";
import styles from "./MemberArea.module.css";

type Member = Dictionary["accountPage"]["member"];
type Mode = "summary" | "pick" | "confirm" | "pay";

/**
 * A registered member's package area: pick a package and billing cycle, then Pay Now (send a receipt) or Pay Later (the choice
 * is only saved). Nothing is charged and nothing is activated here: a package starts only after staff verify a receipt.
 * Prices come from the database fee list passed in; no figure is written in this file.
 */
export function PackageSection({ lang, userId, fees, selection, payment, reviewing, lapsed, dict: m }: {
  lang: Locale; userId: string; fees: Fee[]; selection: { category: MembershipCategoryKey; plan: Plan } | null; payment: OwnPayment | null;
  reviewing: boolean; lapsed: boolean; dict: { free: Member["free"]; payment: Member["payment"]; categories: Record<MembershipCategoryKey, string> };
}) {
  const f = m.free;
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(selection ? "summary" : "pick");
  const [cycle, setCycle] = useState<Plan>(selection?.plan ?? "yearly");
  const [chosen, setChosen] = useState<MembershipCategoryKey | null>(selection?.category ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<SelectError | null>(null);

  if (reviewing) return <p role="status">{f.pendingText}</p>;

  async function save(next: Mode) {
    if (!chosen || busy) return;
    setBusy(true);
    setError(null);
    const failed = await selectPackage(chosen, cycle);
    setBusy(false);
    if (failed) return setError(failed);
    setMode(next);
    router.refresh();
  }

  const amount = chosen ? packageFee(fees, chosen, cycle) : null;
  const totals = chosen ? monthlyTotals(fees, chosen) : null;
  const catName = (c: MembershipCategoryKey) => m.free.cats[c];
  const label = chosen ? `${catName(chosen)}, ${cycle === "monthly" ? f.monthly : f.yearly}` : "";

  if (mode === "summary" && selection) {
    const due = packageFee(fees, selection.category, selection.plan);
    return (
      <>
        <dl className={styles.facts}>
          <dt>{f.selectedTitle}</dt>
          <dd><strong>{catName(selection.category)}</strong>, {selection.plan === "monthly" ? f.monthly : f.yearly}</dd>
          <dt>{m.payment.amountDue}</dt>
          <dd>{due === null ? "-" : tsh(due)}</dd>
          <dt>{f.awaitingPayment}</dt>
          <dd><strong>{f.awaiting}</strong></dd>
        </dl>
        <div className={styles.actions}>
          <button type="button" className={lg.submit} onClick={() => setMode("pay")}>{lapsed ? f.payToContinue : f.continuePay}</button>
          <button type="button" className={styles.link} onClick={() => setMode("pick")}>{f.change}</button>
        </div>
      </>
    );
  }

  if (mode === "pay" && chosen) {
    return (
      <PaymentCard userId={userId} payment={payment} open amountDue={amount} forLabel={`${m.payment.forPackage}: ${label}`} dict={m.payment} />
    );
  }

  if (mode === "confirm" && chosen) {
    return (
      <div role="group" aria-label={f.confirmTitle}>
        <h3>{f.confirmTitle}</h3>
        <dl className={styles.facts}>
          <dt>{f.packageLabel}</dt><dd><strong>{catName(chosen)}</strong></dd>
          <dt>{f.cycle}</dt><dd>{cycle === "monthly" ? f.monthly : f.yearly}</dd>
          <dt>{m.payment.amountDue}</dt><dd><strong data-testid="selected-amount">{amount === null ? "-" : tsh(amount)}</strong> {cycle === "monthly" ? f.perMonth : f.perYear}</dd>
        </dl>
        {cycle === "monthly" && totals && <p>{f.monthlyNote.replace("{total}", tsh(totals.total)).replace("{extra}", tsh(totals.extra))}</p>}
        <p>{m.payment.instructions}</p>
        <div className={styles.actions}>
          <button type="button" className={lg.submit} disabled={busy || amount === null} onClick={() => save("pay")}>{busy ? f.saving : f.payNow}</button>
          <span>{f.payNowHelp}</span>
          <button type="button" className={styles.secondary} disabled={busy || amount === null} onClick={() => save("summary")}>{f.payLater}</button>
          <span>{f.payLaterHelp}</span>
          <button type="button" className={styles.link} onClick={() => setMode("pick")}>{f.back}</button>
        </div>
        {error && <Alert kind="error">{f.selectErrors[error]}</Alert>}
      </div>
    );
  }

  return (
    <div role="group" aria-label={f.packagesTitle}>
      <fieldset className={styles.cycle}>
        <legend>{f.cycle}</legend>
        {(["monthly", "yearly"] as const).map((p) => (
          <label key={p}><input type="radio" name="cycle" value={p} checked={cycle === p} onChange={() => setCycle(p)} /> {p === "monthly" ? f.monthly : f.yearly}</label>
        ))}
      </fieldset>
      <div className={styles.packages}>
        {MEMBERSHIP_CATEGORY_KEYS.map((c) => {
          const month = packageFee(fees, c, "monthly");
          const year = packageFee(fees, c, "yearly");
          return (
            <article key={c} className={styles.package} aria-label={catName(c)} data-category={c}>
              <h3>{catName(c)}</h3>
              <p>{f.monthly}: <strong>{month === null ? "-" : tsh(month)}</strong></p>
              <p>{f.yearly}: <strong>{year === null ? "-" : tsh(year)}</strong></p>
              <div data-testid="package-benefits">
                <p><strong>{f.benefitsProvisional}</strong></p>
                {PACKAGE_BENEFITS[c][lang].length === 0 ? <p>{f.benefitsFinalising}</p> : <ul>{PACKAGE_BENEFITS[c][lang].map((b) => <li key={b}>{b}</li>)}</ul>}
              </div>
              <button type="button" className={lg.submit} disabled={(cycle === "monthly" ? month : year) === null} onClick={() => { setChosen(c); setMode("confirm"); }}>{f.choose} {catName(c)}</button>
            </article>
          );
        })}
      </div>
      <p>{f.benefitsNote}</p>
    </div>
  );
}
