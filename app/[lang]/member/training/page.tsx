import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, GraduationCap } from "lucide-react";
import { Breadcrumb } from "@/components/Breadcrumb";
import pm from "@/components/member/Profile.module.css";
import rq from "@/components/member/requests/Requests.module.css";
import { memberPath, publicPageFor } from "@/components/member/sections";
import styles from "@/components/member/training/Training.module.css";
import { TrainingHero } from "@/components/member/training/TrainingHero";
import { TrainingView } from "@/components/member/training/TrainingView";
import { requireMember } from "@/lib/auth/member";
import { getTraining } from "@/lib/data/training";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).portal.nav.training } : {};
}

/** Mafunzo: member training. Without a backend, or without an approved entitlement, it says so; demo records need an explicit non-production opt-in. */
export default async function TrainingPage({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { membership } = await requireMember(lang);
  if (membership.kind !== "active") return null;
  const d = getDictionary(lang).portal;
  const p = d.trainingPage;
  const state = getTraining(lang, membership);
  const publicPage = publicPageFor(lang, "training");

  return (
    <>
      <div className={pm.crumb}>
        <Breadcrumb label={p.crumbLabel} items={[{ label: d.nav.dashboard, href: memberPath(lang, "dashboard") }, { label: d.nav.training }]} />
      </div>
      <div className={rq.page}>
      <div className={rq.head}>
        <div className={rq.titleBlock}><h1>{d.nav.training}</h1><p>{p.subtitle}</p></div>
      </div>
      <div className={`${rq.newWrap} ${styles.customWrap}`}>
        <Link href={memberPath(lang, "service-requests")} className={`${rq.btnGold} ${styles.btnCustom}`}><CalendarDays size={20} aria-hidden="true" />{p.custom}</Link>
      </div>
      {state.kind === "demo" ? (
        <>
          <TrainingHero dict={p} listId="tr-list" />
          <TrainingView lang={lang} dict={p} rows={state.rows} base={memberPath(lang, "training")} />
        </>
      ) : (
        <div className={rq.empty} role="status" data-testid={state.kind}>
          <GraduationCap size={36} aria-hidden="true" />
          <strong>{state.kind === "restricted" ? p.restrictedTitle : p.unavailableTitle}</strong>
          <p>{state.kind === "restricted" ? p.restricted : p.unavailable}</p>
          {publicPage && <Link href={publicPage} className={rq.btnOutline}>{p.publicPage}</Link>}
        </div>
      )}
      </div>
    </>
  );
}
