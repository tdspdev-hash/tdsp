"use client";

import { useEffect, useRef } from "react";
import { useFieldArray, useWatch, type FieldError, type UseFormReturn } from "react-hook-form";
import type { z } from "zod";
import type { OrganisationDictionary } from "@/lib/i18n/dictionaries/organisation-sw";
import { ID_DOC_TYPES } from "@/lib/membership/idDocument";
import { NATIONAL_ID_KEYS } from "@/lib/membership/identification";
import { PHOTO_TYPES } from "@/lib/membership/photo";
import { createOrganisationSchema, GROUP_ROLES, MAX_REPRESENTATIVES, MIN_REPRESENTATIVES } from "@/lib/validation/organisation";
import lg from "../account/LoginContent.module.css";
import styles from "../account/MemberArea.module.css";
import ui from "../ui.module.css";
import own from "./OrganisationFields.module.css";

export type OrganisationInput = z.input<ReturnType<typeof createOrganisationSchema>>;
export type OrganisationValues = z.output<ReturnType<typeof createOrganisationSchema>>;
export type OrganisationForm = UseFormReturn<OrganisationInput, unknown, OrganisationValues>;

const emptyRep = { fullName: "", role: "", phone: "", idType: "" as never, idNumber: "", photo: null as never, idDocument: null as never };
export const EMPTY_ORGANISATION: OrganisationInput = { orgType: "group", name: "", registrationNumber: "", registeredOn: "", certificate: null as never, authorisation: null as never, representatives: Array.from({ length: MIN_REPRESENTATIVES }, () => ({ ...emptyRep })), consent: false as never };

/** The organisation and its two or three representatives. No <form> element here, so it can sit inside another form. */
export function OrganisationFields({ form, d, fixedType = false }: { form: OrganisationForm; d: OrganisationDictionary; fixedType?: boolean }) {
  const { register, control, setValue, getValues, formState: { errors } } = form;
  const reps = useFieldArray({ control, name: "representatives" });

  // A group always lists its three leaders; their positions are set here, not typed.
  const group = useWatch({ control, name: "orgType" }) === "group";
  const wasGroup = useRef(false);
  const { append } = reps;
  useEffect(() => {
    if (group) {
      while (getValues("representatives").length < GROUP_ROLES.length) append({ ...emptyRep }, { shouldFocus: false });
      GROUP_ROLES.forEach((role, i) => setValue(`representatives.${i}.role`, role));
    } else if (wasGroup.current) {
      getValues("representatives").forEach((_, i) => setValue(`representatives.${i}.role`, ""));
    }
    wasGroup.current = group;
  }, [group, append, getValues, setValue]);

  const field = (id: string, label: string, error: FieldError | undefined, input: React.ReactNode) => (
    <div className={lg.field}>
      <label htmlFor={id}>{label}</label>
      <span className={lg.control}>{input}</span>
      {error && <p role="alert" className={lg.error}>{error.message}</p>}
    </div>
  );
  const fileProps = (name: "certificate" | "authorisation" | `representatives.${number}.photo` | `representatives.${number}.idDocument`, id: string, accept: readonly string[]) => ({
    id, type: "file", className: own.file, accept: accept.join(","), onChange: (e: React.ChangeEvent<HTMLInputElement>) => setValue(name, e.target.files?.[0] as File, { shouldValidate: true }),
  });

  return (
    <div className={styles.stack}>
        {!fixedType && field("org-type", d.orgType, errors.orgType, <select id="org-type" {...register("orgType")}><option value="group">{d.types.group}</option><option value="ngo">{d.types.ngo}</option><option value="institution">{d.types.institution}</option></select>)}
        {field("org-name", d.name, errors.name, <input id="org-name" maxLength={200} {...register("name")} />)}
        {field("org-reg", d.registrationNumber, errors.registrationNumber, <input id="org-reg" maxLength={60} {...register("registrationNumber")} />)}
        {field("org-date", d.registeredOn, errors.registeredOn, <input id="org-date" type="date" {...register("registeredOn")} />)}
        {field("org-cert", d.certificate, errors.certificate as FieldError | undefined, <input {...fileProps("certificate", "org-cert", ID_DOC_TYPES)} />)}
        {field("org-auth", d.authorisation, errors.authorisation as FieldError | undefined, <input {...fileProps("authorisation", "org-auth", ID_DOC_TYPES)} />)}
        {reps.fields.map((rep, i) => {
          const err = errors.representatives?.[i];
          const id = (k: string) => `org-rep-${i}-${k}`;
          return (
            <fieldset key={rep.id} className={`${styles.stack} ${own.rep}`}>
              <legend className={ui.label}>{group ? d.groupRoles[i] : d.representative.replace("{n}", String(i + 1))}</legend>
              {field(id("name"), d.fullName, err?.fullName, <input id={id("name")} maxLength={200} {...register(`representatives.${i}.fullName`)} />)}
              {!group && field(id("role"), d.role, err?.role, <input id={id("role")} maxLength={60} {...register(`representatives.${i}.role`)} />)}
              {field(id("phone"), d.phone, err?.phone, <input id={id("phone")} inputMode="tel" maxLength={12} {...register(`representatives.${i}.phone`)} />)}
              {field(id("idtype"), d.idType, err?.idType, <select id={id("idtype")} {...register(`representatives.${i}.idType`)}><option value="" /><optgroup label={d.idScopes.national}>{NATIONAL_ID_KEYS.map((k) => <option key={k} value={k}>{d.idTypes[k]}</option>)}</optgroup><optgroup label={d.idScopes.international}><option value="passport">{d.idTypes.passport}</option></optgroup></select>)}
              {field(id("idno"), d.idNumber, err?.idNumber, <input id={id("idno")} autoComplete="off" maxLength={30} {...register(`representatives.${i}.idNumber`)} />)}
              {field(id("iddoc"), d.idDocument, err?.idDocument as FieldError | undefined, <input {...fileProps(`representatives.${i}.idDocument`, id("iddoc"), ID_DOC_TYPES)} />)}
              {field(id("photo"), d.photo, err?.photo as FieldError | undefined, <input {...fileProps(`representatives.${i}.photo`, id("photo"), PHOTO_TYPES)} />)}
              {!group && reps.fields.length > MIN_REPRESENTATIVES && <button type="button" className={styles.link} onClick={() => reps.remove(i)}>{d.remove}</button>}
            </fieldset>
          );
        })}
        {reps.fields.length < MAX_REPRESENTATIVES && <button type="button" className={styles.link} onClick={() => reps.append({ ...emptyRep })}>{d.add}</button>}
        <label className={ui.choice}><input type="checkbox" {...register("consent")} /><span>{d.consent}</span></label>
        {errors.consent && <p role="alert" className={lg.error}>{errors.consent.message}</p>}
    </div>
  );
}
