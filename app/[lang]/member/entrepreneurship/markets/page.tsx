import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/member/entrepreneurship/PageHead";
import styles from "@/components/member/entrepreneurship/Entrepreneurship.module.css";
import { memberPath } from "@/components/member/sections";
import { requireMember } from "@/lib/auth/member";
import { getMarkets } from "@/lib/data/markets";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).portal.entrepreneurship.markets.title } : {};
}

/** Markets and Customers: points to the existing Markets module (no second marketplace) and states honestly what data it has. */
export default async function EntrepreneurshipMarketsPage({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { membership } = await requireMember(lang);
  if (membership.kind !== "active") return null;
  const m = getDictionary(lang).portal.entrepreneurship.markets;
  const state = await getMarkets(lang);
  return (
    <>
      <PageHead title={m.title} text={m.intro} />
      <section className={styles.card} aria-labelledby="ent-mk-state">
        <h2 id="ent-mk-state">{m.stateLabel}</h2>
        <p role="status" className={state.kind === "demo" ? `${styles.note} ${styles.noteWarn}` : styles.note} data-testid="markets-state" data-kind={state.kind}>{state.kind === "demo" ? m.stateDemo : state.kind === "live" ? m.stateLive.replace("{n}", String(state.approved.length)) : m.stateUnavailable}</p>
        <p className={styles.muted} style={{ marginTop: "var(--space-3)" }}>{m.note}</p>
        <Link href={memberPath(lang, "markets")} className={styles.btnOutline}>{m.open}</Link>
      </section>
    </>
  );
}
