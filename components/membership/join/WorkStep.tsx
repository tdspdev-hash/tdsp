"use client";

import { useFormContext, useWatch } from "react-hook-form";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { APPLICANT_TYPE_KEYS, type RegisterValues } from "@/lib/validation/auth";
import lg from "../../account/LoginContent.module.css";
import ui from "../../ui.module.css";
import styles from "./Join.module.css";
import { JoinField } from "./JoinField";

type Props = { dict: Pick<Dictionary, "join" | "form">; /** Join asks group/NGO first, so only the personal types are listed here. */ kindChosen?: boolean };

/** Step 3: main activity and the seven applicant types from the paper form ("Nyingine" asks for a description). */
export function WorkStep({ dict: { join, form }, kindChosen = false }: Props) {
  const { register, control, formState: { errors } } = useFormContext<RegisterValues>();
  const type = useWatch({ control, name: "applicantType" });
  return (
    <div className={styles.stack}>
      <JoinField id="occupation" label={join.fields.occupation} optional={form.optional} help={join.work.occupationHelp}>
        {(a) => <input {...a} maxLength={200} {...register("occupation")} />}
      </JoinField>
      {!(kindChosen && (type === "group" || type === "company_institution")) && <div className={ui.field} role="radiogroup" aria-label={join.work.typeGroup} aria-required="true">
        <span className={ui.label}>{join.work.typeGroup} <span className={lg.star} aria-hidden="true">*</span></span>
        <div className={styles.chips}>
          {APPLICANT_TYPE_KEYS.filter((k) => !kindChosen || (k !== "group" && k !== "company_institution")).map((key) => (
            <label key={key} className={`${styles.chip} ${type === key ? styles.chipOn : ""}`}>
              <input type="radio" value={key} {...register("applicantType")} />
              <span className={styles.chipDot} aria-hidden="true" />
              <span>{join.applicantTypes[key]}</span>
            </label>
          ))}
        </div>
        {errors.applicantType && <p role="alert" className={lg.error}>{errors.applicantType.message}</p>}
      </div>}
      {type === "other" && (
        <JoinField id="applicantTypeOther" label={join.fields.applicantTypeOther}>
          {(a) => <input {...a} maxLength={100} {...register("applicantTypeOther")} />}
        </JoinField>
      )}
    </div>
  );
}
