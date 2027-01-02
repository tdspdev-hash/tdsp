"use client";

import { useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { IdCard } from "lucide-react";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { MEMBERSHIP_FEATURES } from "@/lib/membership/features";
import { ID_SCOPES, NATIONAL_ID_KEYS, type IdScope } from "@/lib/membership/identification";
import type { RegisterValues } from "@/lib/validation/auth";
import ui from "../../ui.module.css";
import lg from "../../account/LoginContent.module.css";
import styles from "./Join.module.css";
import { IdDocumentUpload } from "./IdDocumentUpload";
import { InactiveSection } from "./InactiveSection";
import { JoinField } from "./JoinField";

type Props = { dict: Pick<Dictionary, "join" | "form">; /** false for an agent registering someone else: the member adds the document later from their own account. */ idDocumentUpload?: boolean };

/** Step 2: location, age confirmation. Identification is inactive until TDSP decides (D23). */
export function IdentityLocationStep({ dict: { join, form }, idDocumentUpload = true }: Props) {
  const { register, control, setValue, formState: { errors } } = useFormContext<RegisterValues>();
  const idDocument = useWatch({ control, name: "idDocument" });
  const idType = useWatch({ control, name: "idType" });
  // The scope follows a chosen type (so it survives a restored draft); before that it is what the person clicked.
  const [picked, setPicked] = useState<IdScope | "">("");
  const scope: IdScope | "" = idType === "passport" ? "international" : idType ? "national" : picked;
  const chooseScope = (next: IdScope) => { setPicked(next); setValue("idType", next === "international" ? "passport" : "", { shouldValidate: next === "international" }); };
  return (
    <div className={styles.stack}>
      <section className={styles.group} aria-labelledby="grp-id">
        <h3 id="grp-id">{join.identity.sectionId}</h3>
        {MEMBERSHIP_FEATURES.identification ? (
          <>
            <div className={ui.field} role="radiogroup" aria-label={join.details.idLabel} aria-required="true">
              <span className={ui.label}>{join.details.idLabel} <span className={lg.star} aria-hidden="true">*</span></span>
              <div className={styles.chips}>
                {ID_SCOPES.map((key) => (
                  <label key={key} className={`${styles.chip} ${scope === key ? styles.chipOn : ""}`}>
                    <input type="radio" name="idScope" checked={scope === key} onChange={() => chooseScope(key)} />
                    <span className={styles.chipDot} aria-hidden="true" />
                    <span>{join.details.idScopes[key]}</span>
                  </label>
                ))}
              </div>
              {scope && (
                <div className={styles.chips}>
                  {(scope === "national" ? NATIONAL_ID_KEYS : (["passport"] as const)).map((key) => (
                    <label key={key} className={`${styles.chip} ${idType === key ? styles.chipOn : ""}`}>
                      <input type="radio" value={key} {...register("idType")} />
                      <span className={styles.chipDot} aria-hidden="true" />
                      <span>{join.details.idTypes[key]}</span>
                    </label>
                  ))}
                </div>
              )}
              {errors.idType && <p role="alert" className={lg.error}>{errors.idType.message}</p>}
            </div>
            <JoinField id="idNumber" label={idType && idType in join.details.idNumbers ? join.details.idNumbers[idType as keyof typeof join.details.idNumbers] : join.details.idLabel} icon={<IdCard size={22} aria-hidden="true" />} help={join.details.idHelp}>
              {(a) => <input {...a} inputMode="text" autoComplete="off" maxLength={30} placeholder={join.details.idNumberPlaceholder} {...register("idNumber")} />}
            </JoinField>
            {idDocumentUpload && <div className={ui.field}>
              <span className={ui.label} id="id-document-label">{join.details.idDocLabel} <span className={lg.star} aria-hidden="true">*</span></span>
              <p className={ui.hint}>{join.details.idDocHelp}</p>
              <IdDocumentUpload id="idDocument" file={idDocument ?? null} onChange={(f) => setValue("idDocument", f, { shouldValidate: true })} dict={{ details: join.details, errors: join.errors }} error={errors.idDocument?.message as string | undefined} />
            </div>}
          </>
        ) : (
          <InactiveSection Icon={IdCard} label={join.inactive.identification} note={join.inactive.note} badge={join.inactive.badge} />
        )}
      </section>
      <section className={styles.group} aria-labelledby="grp-loc">
        <h3 id="grp-loc">{join.identity.sectionLocation}</h3>
        <div className={styles.fields}>
          <JoinField id="region" label={join.fields.region}>{(a) => <input {...a} autoComplete="address-level1" {...register("region")} />}</JoinField>
          <JoinField id="district" label={join.fields.district}>{(a) => <input {...a} autoComplete="address-level2" {...register("district")} />}</JoinField>
          <JoinField id="ward" label={join.fields.ward}>{(a) => <input {...a} {...register("ward")} />}</JoinField>
          <JoinField id="village" label={join.fields.village} optional={form.optional}>{(a) => <input {...a} {...register("village")} />}</JoinField>
        </div>
        <p className={ui.hint}>{join.identity.locationHelp}</p>
      </section>
      <section className={styles.group} aria-labelledby="grp-age">
        <h3 id="grp-age">{join.identity.sectionAge}</h3>
        <div className={ui.field}>
          <label className={ui.choice}>
            <input type="checkbox" aria-invalid={errors.adult ? "true" : undefined} aria-describedby={errors.adult ? "adult-error" : undefined} {...register("adult")} />
            <span>{join.fields.adult}</span>
          </label>
          {errors.adult && <p id="adult-error" role="alert" className={lg.error}>{errors.adult.message}</p>}
        </div>
      </section>
    </div>
  );
}
