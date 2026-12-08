import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/member/entrepreneurship/PageHead";
import styles from "@/components/member/entrepreneurship/Entrepreneurship.module.css";
import { memberPath } from "@/components/member/sections";
import { requireMember } from "@/lib/auth/member";
import { getTraining } from "@/lib/data/training";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";

type Props = { params: Promise<{ lang: string }> };
const TOPICS = ["planning", "finance", "records", "marketing", "customers", "basics"] as const;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).portal.entrepreneurship.training.title } : {};
}

/** Entrepreneurship Training: suggested topics (labelled as suggestions) and a link to the existing Training module. No course, date, trainer or certificate is invented. */
export default async function EntrepreneurshipTrainingPage({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { membership } = await requireMember(lang);
  if (membership.kind !== "active") return null;
  const t = getDictionary(lang).portal.entrepreneurship.training;
  const state = getTraining(lang, membership);
  return (
    <>
      <PageHead title={t.title} text={t.intro} />
      <section className={styles.card} aria-labelledby="ent-tr-topics">
        <h2 id="ent-tr-topics">{t.topicsTitle}</h2>
        <ul className={styles.topics}>{TOPICS.map((k) => <li key={k}>{t.topics[k]}</li>)}</ul>
        <p className={styles.hint} style={{ marginTop: "var(--space-3)" }}>{t.topicsNote}</p>
      </section>
      <section className={styles.card} aria-labelledby="ent-tr-state">
        <h2 id="ent-tr-state">{t.stateLabel}</h2>
        <p role="status" className={state.kind === "demo" ? `${styles.note} ${styles.noteWarn}` : styles.note} data-testid="training-state" data-kind={state.kind}>{state.kind === "demo" ? t.stateDemo : t.stateUnavailable}</p>
        <Link href={memberPath(lang, "training")} className={styles.btnOutline} style={{ marginTop: "var(--space-3)" }}>{t.open}</Link>
      </section>
    </>
  );
}
