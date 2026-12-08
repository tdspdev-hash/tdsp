"use client";

import { useRouter } from "next/navigation";
import { Fragment, useEffect, useMemo, useState, type ReactNode } from "react";
import { Lock, Save, UserRound } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { updateProfile, type AuthResult } from "@/lib/auth/client";
import type { Profile } from "@/lib/data/profile";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { GENDER_KEYS, createProfileSchema, type ProfileValues } from "@/lib/validation/auth";
import { Alert } from "../forms/Alert";
import ui from "../ui.module.css";
import lg from "./LoginContent.module.css";
import pm from "../member/Profile.module.css";

type Props = {
  userId: string;
  profile: Profile;
  /** The member portal layout: header band, two-column fields, gender and areas cards, privacy note and actions. */
  portal?: { title: string; intro: string; privacy: string; cancel: string };
  /** Read-only card shown beside the form on desktop (below it on phones). */
  aside?: ReactNode;
  /** Agent assisted view: saves through the agent's own function instead of the signed-in profile. */
  onSave?: (values: ProfileValues) => Promise<AuthResult>;
  /** Fields shown but not editable (the phone number identifies the account; name and gender once applied). */
  locked?: readonly ("fullName" | "phone" | "gender")[];
  dict: { join: Dictionary["join"]; form: Dictionary["form"]; profile: Dictionary["accountPage"]["member"]["profile"] };
};

const TEXT_FIELDS = [
  { id: "fullName", max: 200, optional: false },
  { id: "region", max: 100, optional: false },
  { id: "district", max: 100, optional: false },
  { id: "ward", max: 100, optional: false },
  { id: "village", max: 100, optional: true },
  { id: "occupation", max: 200, optional: true },
] as const;

/** The signed-in user's own details. Row Level Security allows updating their own row only. */
export function ProfileForm({ userId, profile, dict, portal, aside, onSave, locked = [] }: Props) {
  const { join, form } = dict;
  const schema = useMemo(
    () => createProfileSchema({ ...join.errors, fullNameRequired: dict.profile.fullNameRequired }),
    [join.errors, dict.profile.fullNameRequired],
  );
  const [result, setResult] = useState<AuthResult | null>(null);
  const router = useRouter();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ProfileValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: profile.full_name,
      phone: profile.phone?.replace(/^\+255/, "") ?? "",
      gender: GENDER_KEYS.find((k) => k === profile.gender) ?? "",
      region: profile.region ?? "",
      district: profile.district ?? "",
      ward: profile.ward ?? "",
      village: profile.village ?? "",
      occupation: profile.occupation ?? "",
    },
  });

  // Leaving the page (reload, close, typing a new address) with unsaved edits asks the browser to confirm.
  useEffect(() => {
    if (!isDirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  const onSubmit = async (values: ProfileValues) => {
    setResult(null);
    const res = onSave ? await onSave(values) : await updateProfile(userId, values);
    setResult(res);
    if (res.status === "ok") {
      reset(values); // "Cancel" now goes back to what was just saved
      router.refresh();
    }
  };

  const labels = { fullName: dict.profile.fullName, region: join.fields.region, district: join.fields.district, ward: join.fields.ward, village: join.fields.village, occupation: join.fields.occupation };
  const attrs = (id: keyof ProfileValues) => ({ id: `pf-${id}`, "aria-invalid": errors[id] ? ("true" as const) : undefined, "aria-describedby": errors[id] ? `pf-${id}-error` : undefined });
  const error = (id: keyof ProfileValues) =>
    errors[id] && <p id={`pf-${id}-error`} role="alert" className={lg.error}>{errors[id]?.message as string}</p>;
  const mark = (optional: boolean) =>
    optional ? <span className={ui.optional}>({form.optional})</span> : <span className={lg.star} aria-hidden="true">*</span>;

  const phoneField = (
    <div className={`${lg.field} ${portal ? pm.pairEnd : ""}`}>
      <label htmlFor="pf-phone">{join.fields.phone} {mark(false)}</label>
      <span className={`${lg.control} ${errors.phone ? lg.invalid : ""}`}>
        <span title={join.hints.countryCode}>+255</span>
        <input {...attrs("phone")} type="tel" inputMode="tel" autoComplete="tel-national" readOnly={locked.includes("phone")} {...register("phone")} />
      </span>
      {error("phone")}
    </div>
  );

  const fields = TEXT_FIELDS.map(({ id, max, optional }) => (
    <Fragment key={id}>
      <div className={`${lg.field} ${portal && id === "occupation" ? pm.wide : ""} ${portal && id !== "fullName" ? pm.stack : ""}`}>
        <label htmlFor={`pf-${id}`}>{labels[id]} {portal && optional ? null : mark(optional)}</label>
        <span className={`${lg.control} ${errors[id] ? lg.invalid : ""}`}>
          <input {...attrs(id)} maxLength={max} readOnly={id === "fullName" && locked.includes("fullName")} {...register(id)} />
        </span>
        {error(id)}
      </div>
      {id === "fullName" && phoneField}
    </Fragment>
  ));

  const genderChoices = GENDER_KEYS.map((key) => (
    <label key={key} className={ui.choice}><input type="radio" value={key} disabled={locked.includes("gender") && key !== profile.gender} {...register("gender")} /><span>{join.gender[key]}</span></label>
  ));
  const status = result && (
    <Alert kind={result.status === "ok" ? "success" : "error"}>
      {result.status === "ok" ? dict.profile.saved : result.status === "not_configured" ? form.notConfigured : form.genericError}
    </Alert>
  );
  const save = (
    <button type="submit" className={portal ? `${lg.submit} ${pm.save}` : lg.submit} disabled={isSubmitting}>
      {isSubmitting ? form.sending : dict.profile.save}
    </button>
  );

  if (portal) {
    return (
      <form onSubmit={handleSubmit(onSubmit)} noValidate className={pm.layout} id="profile-form">
        <section className={pm.main} aria-labelledby="pf-title">
          <header className={pm.head}>
            <span className={pm.headIcon} aria-hidden="true"><UserRound size={22} /></span>
            <div>
              <h2 id="pf-title">{portal.title}</h2>
              <p>{portal.intro}</p>
            </div>
          </header>
          <div className={pm.fields}>
            {fields}
            <fieldset className={`${pm.gender} ${pm.wide}`}>
              <legend>{join.fields.gender}</legend>
              <div className={`${ui.choices} ${pm.genderChoices}`} role="radiogroup" aria-label={join.fields.gender}>{genderChoices}</div>
            </fieldset>
          </div>
        </section>
        {aside}
        <p className={pm.privacy}><Lock size={22} aria-hidden="true" />{portal.privacy}</p>
        <div className={pm.actions}>
          <button type="button" className={pm.cancel} disabled={isSubmitting} onClick={() => { reset(); setResult(null); }}>{portal.cancel}</button>
          <button type="submit" className={`${lg.submit} ${pm.save}`} disabled={isSubmitting}><Save size={20} aria-hidden="true" />{isSubmitting ? form.sending : dict.profile.save}</button>
        </div>
        {status && <div className={pm.result}>{status}</div>}
      </form>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className={lg.form}>
      {fields}

      <div className={ui.field} role="radiogroup" aria-label={join.fields.gender}>
        <span className={ui.label}>{join.fields.gender} {mark(true)}</span>
        <div className={ui.choices}>{genderChoices}</div>
      </div>

      {status}
      {save}
    </form>
  );
}
