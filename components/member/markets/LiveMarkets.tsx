"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Eye, Plus, Search, Store } from "lucide-react";
import { Alert } from "@/components/forms/Alert";
import { shortDate } from "@/components/member/membership/format";
import rq from "@/components/member/requests/Requests.module.css";
import styles from "./Markets.module.css";
import type { MarketListing, OwnListing, OwnNeed } from "@/lib/data/markets";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { createClient } from "@/lib/supabase/client";

type Dict = Dictionary["portal"]["marketsPage"];
type Props = { lang: Locale; title: string; dict: Dict; base: string; approved: MarketListing[]; mine: OwnListing[]; needs: OwnNeed[] };

/** The real marketplace: list produce or what you want to buy, withdraw your own, and search the approved listings. */
export function LiveMarkets({ lang, title, dict, base, approved, mine, needs }: Props) {
  const t = dict.live;
  const router = useRouter();
  const [open, setOpen] = useState<"listing" | "need" | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const shown = approved.filter((l) => !q || `${l.produce} ${l.quantity ?? ""}`.toLowerCase().includes(q));
  const day = (v: string) => shortDate(lang, `${v.slice(0, 10)}T00:00:00Z`);
  const period = (l: MarketListing) => (l.from || l.until ? `${t.available}: ${l.from ? day(l.from) : "…"} – ${l.until ? day(l.until) : "…"}` : null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const v = (name: string) => String(new FormData(form).get(name) ?? "").trim();
    const [produce, quantity, from, until] = [v("produce"), v("quantity"), v("from"), v("until")];
    if (produce.length < 2) return setMsg({ kind: "error", text: t.invalidProduce });
    if (from && until && until < from) return setMsg({ kind: "error", text: t.invalidDates });
    setBusy(true);
    setMsg(null);
    // Region and product type stay empty: TDSP has not filled those lists in the database.
    const { error } = await createClient().rpc("submit_market_listing", { p_produce: produce, p_value_chain: null, p_quantity_note: quantity || null, p_region: null, p_district: null, p_from: from || null, p_until: until || null });
    setBusy(false);
    if (error) return setMsg({ kind: "error", text: t.error });
    form.reset();
    setOpen(null);
    setMsg({ kind: "success", text: t.sent });
    router.refresh();
  }

  async function submitNeed(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const v = (name: string) => String(new FormData(form).get(name) ?? "").trim();
    const [product, quantity, neededBy] = [v("product"), v("quantity"), v("neededBy")];
    if (product.length < 2) return setMsg({ kind: "error", text: t.need.invalid });
    setBusy(true);
    setMsg(null);
    const { error } = await createClient().rpc("submit_buyer_requirement", { p_product: product, p_value_chain: null, p_quantity_note: quantity || null, p_region: null, p_district: null, p_needed_by: neededBy || null });
    setBusy(false);
    if (error) return setMsg({ kind: "error", text: t.error });
    form.reset();
    setOpen(null);
    setMsg({ kind: "success", text: t.need.sent });
    router.refresh();
  }

  async function withdraw(id: string, fn: "withdraw_my_market_listing" | "withdraw_my_buyer_requirement") {
    setBusy(true);
    setMsg(null);
    const { error } = await createClient().rpc(fn, { p_id: id });
    setBusy(false);
    if (error) return setMsg({ kind: "error", text: t.error });
    setMsg({ kind: "success", text: fn === "withdraw_my_market_listing" ? t.withdrawn : t.need.withdrawn });
    router.refresh();
  }

  return (
    <div className={rq.page}>
      <div className={rq.head}>
        <div className={rq.titleBlock}><h1>{title}</h1><p>{dict.subtitle}</p></div>
      </div>
      <div className={`${rq.newWrap} ${styles.newButtons}`}>
        <button type="button" className={rq.btnGold} aria-expanded={open === "listing"} aria-controls="mk-form" onClick={() => setOpen(open === "listing" ? null : "listing")}>
          <Plus size={20} aria-hidden="true" />{t.formTitle}
        </button>
        <button type="button" className={rq.btnOutline} aria-expanded={open === "need"} aria-controls="mk-need" onClick={() => setOpen(open === "need" ? null : "need")}>
          <Plus size={20} aria-hidden="true" />{t.need.formTitle}
        </button>
      </div>
      {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
      {open === "listing" && (
        <form id="mk-form" className={styles.form} onSubmit={submit} noValidate aria-label={t.formTitle}>
          <p>{t.formNote}</p>
          <label>{t.produce}<input name="produce" maxLength={100} required /></label>
          <label>{t.quantity}<input name="quantity" maxLength={200} /></label>
          <label>{t.from}<input name="from" type="date" /></label>
          <label>{t.until}<input name="until" type="date" /></label>
          <button type="submit" className={styles.btnSolid} disabled={busy}>{busy ? t.sending : t.submit}</button>
        </form>
      )}
      {open === "need" && (
        <form id="mk-need" className={styles.form} onSubmit={submitNeed} noValidate aria-label={t.need.formTitle}>
          <p>{t.need.formNote}</p>
          <label>{t.need.product}<input name="product" maxLength={100} required /></label>
          <label>{t.quantity}<input name="quantity" maxLength={200} /></label>
          <label>{t.need.neededBy}<input name="neededBy" type="date" /></label>
          <button type="submit" className={styles.btnSolid} disabled={busy}>{busy ? t.sending : t.need.submit}</button>
        </form>
      )}

      <section aria-labelledby="mk-mine">
        <h2 id="mk-mine">{t.mineTitle}</h2>
        {mine.length === 0 ? <p>{t.mineEmpty}</p> : (
          <ul className={styles.grid} data-testid="my-listings">
            {mine.map((l) => (
              <li key={l.id} className={styles.card}>
                <div className={styles.body}>
                  <h3>{l.produce}</h3>
                  {l.quantity && <p className={styles.desc}>{l.quantity}</p>}
                  {period(l) && <p className={styles.where}>{period(l)}</p>}
                  <p className={styles.price}>{t.statuses[l.status]}</p>
                  {l.reviewNote && <p className={styles.desc}>{t.reviewNote}: {l.reviewNote}</p>}
                  {(l.status === "submitted" || l.status === "approved") && (
                    <div className={styles.actions}>
                      <button type="button" className={rq.btnOutline} disabled={busy} onClick={() => withdraw(l.id, "withdraw_my_market_listing")}>{t.withdraw}<span className={rq.srOnly}> {l.produce}</span></button>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="mk-needs">
        <h2 id="mk-needs">{t.need.mineTitle}</h2>
        {needs.length === 0 ? <p>{t.need.mineEmpty}</p> : (
          <ul className={styles.grid} data-testid="my-needs">
            {needs.map((n) => (
              <li key={n.id} className={styles.card}>
                <div className={styles.body}>
                  <h3>{n.product}</h3>
                  {n.quantity && <p className={styles.desc}>{n.quantity}</p>}
                  {n.neededBy && <p className={styles.where}>{t.need.neededBy}: {day(n.neededBy)}</p>}
                  <p className={styles.price}>{t.need.statuses[n.status]}</p>
                  {(n.status === "open" || n.status === "matched") && (
                    <div className={styles.actions}>
                      <button type="button" className={rq.btnOutline} disabled={busy} onClick={() => withdraw(n.id, "withdraw_my_buyer_requirement")}>{t.need.withdraw}<span className={rq.srOnly}> {n.product}</span></button>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="mk-approved">
        <h2 id="mk-approved">{t.approvedTitle}</h2>
        {approved.length === 0 ? (
          <div className={rq.empty} role="status" data-testid="empty"><Store size={36} aria-hidden="true" /><strong>{t.emptyTitle}</strong><p>{t.empty}</p></div>
        ) : (
          <>
            <label className={rq.search}>
              <span className={rq.srOnly}>{dict.searchLabel}</span>
              <Search size={20} aria-hidden="true" />
              <input type="search" value={query} placeholder={dict.search} onChange={(e) => setQuery(e.target.value)} />
            </label>
            {shown.length === 0 ? <p role="status">{dict.noMatch.title}</p> : (
              <ul className={styles.grid} aria-label={dict.listLabel} data-testid="listings">
                {shown.map((l) => (
                  <li key={l.id} className={styles.card}>
                    <div className={styles.body}>
                      <h3>{l.produce}</h3>
                      {l.quantity && <p className={styles.desc}>{l.quantity}</p>}
                      {period(l) && <p className={styles.where}>{period(l)}</p>}
                      <div className={styles.actions}>
                        <Link href={`${base}/${l.id}`} className={styles.btnSolid}><Eye size={16} aria-hidden="true" />{dict.view}<span className={rq.srOnly}> {l.produce}</span></Link>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </section>
      <p className={styles.guarantee}>{dict.guarantee}</p>
    </div>
  );
}
