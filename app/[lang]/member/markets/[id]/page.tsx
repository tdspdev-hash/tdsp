import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin, Phone } from "lucide-react";
import { Breadcrumb } from "@/components/Breadcrumb";
import { shortDate } from "@/components/member/membership/format";
import styles from "@/components/member/markets/Markets.module.css";
import pm from "@/components/member/Profile.module.css";
import rq from "@/components/member/requests/Requests.module.css";
import { memberPath } from "@/components/member/sections";
import { requireMember } from "@/lib/auth/member";
import { getDemoMarket, getMarkets } from "@/lib/data/markets";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { contactPath } from "@/lib/navigation";
import { formatPrice } from "@/lib/markets/config";

type Props = { params: Promise<{ lang: string; id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).portal.nav.markets } : {};
}

/** One marketplace listing. An id this member may not see is a 404. */
export default async function MarketDetailPage({ params }: Props) {
  const { lang, id } = await params;
  if (!isLocale(lang)) notFound();
  const { membership } = await requireMember(lang);
  if (membership.kind !== "active") return null;
  const d = getDictionary(lang).portal;
  const p = d.marketsPage;
  const t = p.detail;
  const base = memberPath(lang, "markets");
  const l = getDemoMarket(lang, id);
  if (!l) {
    // Live: only a listing this member may see (approved, or their own) is found; anything else is a 404.
    const state = await getMarkets(lang);
    const found = state.kind === "live" ? [...state.mine, ...state.approved].find((x) => x.id === id) : undefined;
    if (!found) notFound();
    const own = state.kind === "live" ? state.mine.find((x) => x.id === id) : undefined;
    return (
      <div className={rq.detail}>
        <div className={pm.crumb}>
          <Breadcrumb label={p.crumbLabel} items={[{ label: d.nav.dashboard, href: memberPath(lang, "dashboard") }, { label: d.nav.markets, href: base }, { label: found.produce }]} />
        </div>
        <div className={pm.titleBlock}><h1>{found.produce}</h1></div>
        <section className={rq.detailCard} aria-label={t.description}>
          <dl className={rq.detailRows}>
            {found.quantity && <div><dt>{p.live.quantity}</dt><dd>{found.quantity}</dd></div>}
            {found.from && <div><dt>{p.live.from}</dt><dd>{shortDate(lang, `${found.from}T00:00:00Z`)}</dd></div>}
            {found.until && <div><dt>{p.live.until}</dt><dd>{shortDate(lang, `${found.until}T00:00:00Z`)}</dd></div>}
            {own && <div><dt>{t.status}</dt><dd>{p.live.statuses[own.status]}</dd></div>}
            <div><dt>{t.posted}</dt><dd>{shortDate(lang, found.createdAt)}</dd></div>
          </dl>
        </section>
        <p className={styles.guarantee}>{p.guarantee}</p>
        <p><Link href={contactPath(lang)} className={rq.btnOutline}><Phone size={16} aria-hidden="true" />{p.contact}</Link></p>
        <p><Link href={base} className={rq.backLink}>{t.back}</Link></p>
      </div>
    );
  }

  return (
    <div className={rq.detail}>
      <div className={pm.crumb}>
        <Breadcrumb label={p.crumbLabel} items={[{ label: d.nav.dashboard, href: memberPath(lang, "dashboard") }, { label: d.nav.markets, href: base }, { label: l.title }]} />
      </div>
      <div className={pm.titleBlock}><h1>{l.title}</h1><p className={pm.sub}>{p.categories[l.category]}</p></div>
      {l.image && <div className={`${styles.media} ${styles.detailMedia}`}><Image src={l.image} alt="" fill sizes="(max-width: 900px) 100vw, 640px" className={styles.photo} /></div>}
      <section className={rq.detailCard} aria-labelledby="md-info">
        <h2 id="md-info">{t.description}</h2>
        <p className={rq.detailText}>{l.description}</p>
        <dl className={rq.detailRows}>
          <div><dt>{t.category}</dt><dd>{p.categories[l.category]}</dd></div>
          <div><dt>{t.location}</dt><dd><MapPin size={16} aria-hidden="true" /> {l.area}, {l.region}</dd></div>
          <div><dt>{t.price}</dt><dd>{formatPrice(l, p.priceOnRequest)}</dd></div>
          <div><dt>{t.status}</dt><dd>{t.statuses[l.status]}</dd></div>
          <div><dt>{t.posted}</dt><dd>{shortDate(lang, l.createdAt)}</dd></div>
        </dl>
      </section>
      <p className={styles.guarantee}>{p.guarantee}</p>
      <p><Link href={contactPath(lang)} className={rq.btnOutline}><Phone size={16} aria-hidden="true" />{p.contact}</Link></p>
      <p><Link href={base} className={rq.backLink}>{t.back}</Link></p>
    </div>
  );
}
