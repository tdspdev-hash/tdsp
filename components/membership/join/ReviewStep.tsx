"use client";

import type { ReactNode } from "react";
import { useEffect, useMemo } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { Pencil, User } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { legalPath } from "@/lib/legal";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { CATEGORY_TERMS, type MembershipCategoryKey } from "@/lib/membership/categories";
import { MEMBERSHIP_FEATURES } from "@/lib/membership/features";
import { maskIdNumber } from "@/lib/membership/identification";
import type { RegisterValues } from "@/lib/validation/auth";
import ui from "../../ui.module.css";
import lg from "../../account/LoginContent.module.css";
import styles from "./Join.module.css";
import { InfoNotice } from "./InfoNotice";
import { PendingChip } from "./StatusChip";

type Props = { lang: Locale; dict: Pick<Dictionary, "join" | "form">; onEdit: (step: number) => void; /** Joining fee plus package, formatted. */ total: string; /** A complete receipt was chosen at step 5. */ attached: boolean };

function Section({ title, editLabel, onEdit, children }: { title: string; editLabel: string; onEdit?: () => void; children: ReactNode }) {
  return (
    <section className={styles.sec}>
      <header>
        <h3>{title}</h3>
        {onEdit && <button type="button" className={styles.edit} onClick={onEdit}><Pencil size={16} aria-hidden="true" />{editLabel}</button>}
      </header>
      {children}
    </section>
  );
}

/** Step 6: summary with edit links, the existing truthfulness declaration, and the "not a member yet" notice. */
export function ReviewStep({ lang, dict: { join }, onEdit, total, attached }: Props) {
  const { register, control, formState: { errors } } = useFormContext<RegisterValues>();
  const v = useWatch({ control });
  const r = join.review;
  const photoUrl = useMemo(() => (v.photo instanceof File ? URL.createObjectURL(v.photo) : null), [v.photo]);
  useEffect(() => () => { if (photoUrl) URL.revokeObjectURL(photoUrl); }, [photoUrl]);
  const typeLabel = v.applicantType && v.applicantType in join.applicantTypes ? join.applicantTypes[v.applicantType as keyof typeof join.applicantTypes] : "";
  const catTerms = CATEGORY_TERMS[(v.membershipCategory && v.membershipCategory in CATEGORY_TERMS ? v.membershipCategory : "kawaida") as MembershipCategoryKey];
  const catLabel = v.membershipCategory && v.membershipCategory in join.category.items ? join.category.items[v.membershipCategory as keyof typeof join.category.items] : "";
  return (
    <div className={styles.stack}>
      <Section title={r.sectionPersonal} editLabel={r.edit} onEdit={() => onEdit(1)}>
        <dl className={styles.list}>
          <dt>{r.name}</dt><dd>{v.fullName}</dd>
          <dt>{r.gender}</dt><dd>{v.gender ? join.gender[v.gender as keyof typeof join.gender] : ""}</dd>
          {MEMBERSHIP_FEATURES.dateOfBirth && (<><dt>{join.details.reviewDob}</dt><dd>{v.dateOfBirth}</dd></>)}
          {MEMBERSHIP_FEATURES.photograph && (
            <><dt>{join.details.reviewPhoto}</dt><dd>{photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- local blob preview
              <img src={photoUrl} alt={join.details.previewAlt} className={styles.thumb} />
            ) : <User size={28} aria-hidden="true" />}</dd></>
          )}
        </dl>
      </Section>
      <Section title={r.sectionContact} editLabel={r.edit} onEdit={() => onEdit(1)}>
        <dl className={styles.list}><dt>{r.email}</dt><dd>{v.email}</dd><dt>{r.phone}</dt><dd>+255 {v.phone}</dd></dl>
      </Section>
      <Section title={r.sectionLocation} editLabel={r.edit} onEdit={() => onEdit(2)}>
        <dl className={styles.list}>
          <dt>{r.location}</dt><dd>{[v.village, v.ward, v.district, v.region].filter(Boolean).join(", ")}</dd>
          {MEMBERSHIP_FEATURES.identification && v.idType && v.idType in join.details.idTypes && (<><dt>{join.details.reviewId}</dt><dd>{join.details.idTypes[v.idType as keyof typeof join.details.idTypes]}: {maskIdNumber(v.idNumber ?? "")}</dd></>)}
          {MEMBERSHIP_FEATURES.identification && v.idDocument instanceof File && (<><dt>{join.details.idDocReview}</dt><dd>{v.idDocument.name}</dd></>)}
          <dt>{join.identity.sectionAge}</dt><dd>{r.ageConfirmed}</dd>
        </dl>
      </Section>
      <Section title={r.sectionWork} editLabel={r.edit} onEdit={() => onEdit(3)}>
        <dl className={styles.list}>
          <dt>{r.applicantType}</dt><dd>{typeLabel}{v.applicantType === "other" && v.applicantTypeOther ? `: ${v.applicantTypeOther}` : ""}</dd>
          {v.occupation ? (<><dt>{r.occupation}</dt><dd>{v.occupation}</dd></>) : null}
        </dl>
      </Section>
      <Section title={r.sectionCategory} editLabel={r.edit} onEdit={() => onEdit(4)}>
        <p className={styles.catSum}><strong>{catLabel}</strong><span>{r.categoryNote}</span></p>
        <dl className={styles.list}>
          <dt>{join.category.fee}</dt><dd>{catTerms.fee?.[lang] ?? <PendingChip>{join.category.feeTbc}</PendingChip>}</dd>
          <dt>{join.category.duration}</dt><dd>{catTerms.duration?.[lang] ?? <PendingChip>{join.category.durationTbc}</PendingChip>}</dd>
        </dl>
      </Section>
      <Section title={r.sectionFees} editLabel={r.edit} onEdit={() => onEdit(5)}>
        <dl className={styles.list}><dt>{r.sectionFees}</dt><dd><strong>{total}</strong>. {attached ? r.paymentAttached : r.paymentLater}</dd></dl>
      </Section>
      <InfoNotice tone="caution" title={r.declarationsTitle}>{r.declarationsNote}</InfoNotice>
      <div className={ui.field}>
        <label className={ui.choice}>
          <input type="checkbox" aria-invalid={errors.consent ? "true" : undefined} aria-describedby={errors.consent ? "consent-error" : undefined} {...register("consent")} />
          <span>{join.fields.consent}</span>
        </label>
        {errors.consent && <p id="consent-error" role="alert" className={lg.error}>{errors.consent.message}</p>}
      </div>
      <div className={ui.field}>
        <label className={ui.choice}>
          <input type="checkbox" aria-invalid={errors.terms ? "true" : undefined} aria-describedby={errors.terms ? "terms-error" : undefined} {...register("terms")} />
          <span>
            {join.termsLead} <a href={legalPath(lang, "terms")} target="_blank" rel="noopener">{lang === "sw" ? "Masharti na Vigezo" : "Terms and Conditions"}</a> {join.termsAnd} <a href={legalPath(lang, "privacy")} target="_blank" rel="noopener">{lang === "sw" ? "Sera ya Faragha" : "Privacy Policy"}</a>.
          </span>
        </label>
        {errors.terms && <p id="terms-error" role="alert" className={lg.error}>{errors.terms.message}</p>}
      </div>
      <p className={styles.tdspSide}>{r.tdspSections}</p>
      <InfoNotice tone="safe">{join.stepNote}</InfoNotice>
    </div>
  );
}
