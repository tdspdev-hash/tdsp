import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumb } from "@/components/Breadcrumb";
import mk from "@/components/member/markets/Markets.module.css";
import pm from "@/components/member/Profile.module.css";
import rq from "@/components/member/requests/Requests.module.css";
import { memberPath } from "@/components/member/sections";
import { StatusPill } from "@/components/member/training/TrainingView";
import { requireMember } from "@/lib/auth/member";
import { getTrainingItem } from "@/lib/data/training";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { contactPath } from "@/lib/navigation";
import { formatRange } from "@/lib/training/config";

type Props = { params: Promise<{ lang: string; id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).portal.nav.training } : {};
}

/** One training record. Unknown ids, and every id while training is not switched on, are a 404. Registration is not built: nothing claims success. */
export default async function TrainingDetailPage({ params }: Props) {
  const { lang, id } = await params;
  if (!isLocale(lang)) notFound();
  const { membership } = await requireMember(lang);
  if (membership.kind !== "active") return null;
  const t = getTrainingItem(lang, id);
  if (!t) notFound();
  const d = getDictionary(lang).portal;
  const p = d.trainingPage;
  const x = p.detail;
  const base = memberPath(lang, "training");

  return (
    <div className={rq.detail}>
      <div className={pm.crumb}>
        <Breadcrumb label={p.crumbLabel} items={[{ label: d.nav.dashboard, href: memberPath(lang, "dashboard") }, { label: d.nav.training, href: base }, { label: t.title }]} />
      </div>
      <div className={pm.titleBlock}><h1>{t.title}</h1></div>
      {t.image && <div className={`${mk.media} ${mk.detailMedia}`}><Image src={t.image} alt="" fill sizes="(max-width: 900px) 100vw, 640px" className={mk.photo} /></div>}
      <section className={rq.detailCard} aria-labelledby="td-info">
        <h2 id="td-info">{x.about}</h2>
        <p className={rq.detailText}>{t.description}</p>
        <dl className={rq.detailRows}>
          <div><dt>{x.status}</dt><dd><StatusPill status={t.status} label={p.badge[t.status]} /></dd></div>
          <div><dt>{x.dates}</dt><dd>{formatRange(lang, t.startsOn, t.endsOn)}</dd></div>
          <div><dt>{x.location}</dt><dd>{t.area}, {t.region}</dd></div>
          <div><dt>{x.group}</dt><dd>{p.groups[t.group]}</dd></div>
        </dl>
      </section>
      <section id="tr-registration" className={rq.detailCard} aria-labelledby="td-reg">
        <h2 id="td-reg">{x.registration}</h2>
        <div className={rq.detailText}>
          <p>{t.status === "completed" ? x.reportOff : x.regOff}</p>
          <p><Link href={contactPath(lang)} className={rq.btnOutline}>{x.contact}</Link></p>
        </div>
      </section>
      <p><Link href={base} className={rq.backLink}>{x.back}</Link></p>
    </div>
  );
}
