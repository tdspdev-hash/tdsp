import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Store } from "lucide-react";
import { Breadcrumb } from "@/components/Breadcrumb";
import { LiveMarkets } from "@/components/member/markets/LiveMarkets";
import { MarketsView } from "@/components/member/markets/MarketsView";
import pm from "@/components/member/Profile.module.css";
import rq from "@/components/member/requests/Requests.module.css";
import { memberPath, publicPageFor } from "@/components/member/sections";
import { requireMember } from "@/lib/auth/member";
import { getMarkets } from "@/lib/data/markets";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { contactPath } from "@/lib/navigation";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).portal.nav.markets } : {};
}

/** Masoko: member marketplace, from the database (approved listings and the member's own). */
export default async function MarketsPage({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { membership } = await requireMember(lang);
  if (membership.kind !== "active") return null;
  const d = getDictionary(lang).portal;
  const p = d.marketsPage;
  const state = await getMarkets(lang);
  const publicPage = publicPageFor(lang, "markets");

  return (
    <>
      <div className={pm.crumb}>
        <Breadcrumb label={p.crumbLabel} items={[{ label: d.nav.dashboard, href: memberPath(lang, "dashboard") }, { label: d.nav.markets }]} />
      </div>
      {state.kind === "demo" ? (
        <MarketsView title={d.nav.markets} dict={p} listings={state.listings} base={memberPath(lang, "markets")} contactHref={contactPath(lang)} demo />
      ) : state.kind === "live" ? (
        <LiveMarkets lang={lang} title={d.nav.markets} dict={p} base={memberPath(lang, "markets")} approved={state.approved} mine={state.mine} needs={state.needs} />
      ) : (
        <>
          <div className={pm.titleBlock}><h1>{d.nav.markets}</h1><p className={pm.sub}>{p.subtitle}</p></div>
          <div className={rq.empty} role="alert" data-testid="load-error">
            <Store size={36} aria-hidden="true" />
            <strong>{p.loadError}</strong>
            {publicPage && <Link href={publicPage} className={rq.btnOutline}>{p.publicPage}</Link>}
          </div>
        </>
      )}
    </>
  );
}
