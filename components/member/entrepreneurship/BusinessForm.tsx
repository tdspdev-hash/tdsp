"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createClient } from "@/lib/supabase/client";
import { BUSINESS_STAGES, BUSINESS_STRUCTURES, BUSINESS_TYPES, REGISTRATION_TYPES, isLocked, type VerificationStatus } from "@/lib/entrepreneurship/config";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import type { ReferenceData } from "@/lib/data/businesses";
import { businessSchema, submitErrors, toPayload, type BusinessValues } from "@/lib/validation/business";
import { memberPath } from "../sections";
import styles from "./Entrepreneurship.module.css";

type Dict = Dictionary["portal"]["entrepreneurship"];
type ErrKey = keyof Dict["form"]["errors"];
type Props = { lang: Locale; dict: Dict; reference: ReferenceData; initial: BusinessValues; businessId: string | null; status: VerificationStatus | null };

/**
 * Register or edit one business. Client validation (Zod) mirrors the database; the database function save_my_business is the authority
 * (active members only, own rows only, verification fields cannot be sent). "Save draft" needs only a name; "Save and submit" also needs the key details.
 */
export function BusinessForm({ lang, dict, reference, initial, businessId, status }: Props) {
  const router = useRouter();
  const f = dict.form;
  const [id, setId] = useState<string | null>(businessId); // a second save after a first create updates the same row: no duplicates
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const { register, handleSubmit, control, setError, formState: { errors } } = useForm<BusinessValues>({ resolver: zodResolver(businessSchema), defaultValues: initial, mode: "onBlur" });
  const regType = useWatch({ control, name: "registration_type" });
  const regionId = useWatch({ control, name: "region_id" });
  const districts = reference.districts.filter((d) => !regionId || String(d.regionId) === regionId);
  const locked = status !== null && isLocked(status);
  const err = (k: FieldPath<BusinessValues>) => {
    const m = errors[k]?.message as string | undefined;
    return m ? (f.errors[m as ErrKey] ?? f.errors.generic) : null;
  };

  const field = (k: FieldPath<BusinessValues>, required = false) => ({ id: `biz-${k}`, "aria-invalid": Boolean(errors[k]), "aria-describedby": errors[k] ? `biz-e-${k}` : undefined, "data-required": required || undefined });
  const label = (k: keyof Dict["fields"], required = false) => <label htmlFor={`biz-${k}`}>{dict.fields[k]}{required ? <span aria-hidden="true"> *</span> : <> <em>({f.optional})</em></>}</label>;
  const fieldError = (k: FieldPath<BusinessValues>) => (err(k) ? <small id={`biz-e-${k}`} role="alert">{err(k)}</small> : null);
  const select = (k: "business_type" | "business_structure" | "business_stage", values: readonly string[], names: Record<string, string>, required: boolean) => (
    <div className={styles.field}>
      {label(k, required)}
      <select {...register(k)} {...field(k, required)}>
        <option value="">{f.select}</option>
        {values.map((v) => <option key={v} value={v}>{names[v]}</option>)}
      </select>
      {fieldError(k)}
    </div>
  );
  const input = (k: FieldPath<BusinessValues> & keyof Dict["fields"], required = false, type = "text", extra: Record<string, unknown> = {}) => (
    <div className={styles.field}>
      {label(k, required)}
      <input type={type} {...register(k)} {...field(k, required)} {...extra} />
      {fieldError(k)}
    </div>
  );
  const area = (k: FieldPath<BusinessValues> & keyof Dict["fields"], required = false) => (
    <div className={styles.field}>
      {label(k, required)}
      <textarea {...register(k)} {...field(k, required)} />
      {fieldError(k)}
    </div>
  );

  async function save(values: BusinessValues, andSubmit: boolean) {
    setMessage(null);
    if (andSubmit) {
      const miss = submitErrors(values);
      const keys = Object.keys(miss) as (keyof BusinessValues)[];
      if (keys.length) { keys.forEach((k) => setError(k, { message: miss[k] })); return; }
    }
    setBusy(true);
    const supabase = createClient();
    const saved = await supabase.rpc("save_my_business", { p_id: id, p_data: toPayload(values) });
    if (saved.error) { setBusy(false); return setMessage({ kind: "error", text: f.errors[mapError(saved.error.code, saved.error.message)] }); }
    const newId = String(saved.data);
    setId(newId);
    if (andSubmit) {
      const sub = await supabase.rpc("submit_my_business", { p_id: newId });
      if (sub.error) { setBusy(false); return setMessage({ kind: "error", text: f.errors[mapError(sub.error.code, sub.error.message)] }); }
    }
    setBusy(false);
    setMessage({ kind: "ok", text: andSubmit ? f.submittedOk : f.savedOk });
    router.push(`${memberPath(lang, "entrepreneurship")}/businesses/${newId}`);
    router.refresh();
  }

  if (locked) {
    return <div role="status" className={`${styles.note} ${styles.noteWarn}`}><strong>{f.lockedTitle}</strong><p>{f.lockedText}</p></div>;
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit((v) => save(v, false))} noValidate aria-label={id ? f.titleEdit : f.titleNew}>
      <p className={styles.hint}>{f.intro}</p>
      {status === "verified" && <p role="status" className={`${styles.note} ${styles.noteWarn}`}>{f.editVerifiedWarning}</p>}

      <fieldset className={styles.fieldset}>
        <legend>{f.sections.a}</legend>
        {input("business_name", true, "text", { maxLength: 200, autoComplete: "organization" })}
        {area("business_description")}
        <div className={styles.twoCols}>
          {select("business_type", BUSINESS_TYPES, dict.types, true)}
          {select("business_structure", BUSINESS_STRUCTURES, dict.structures, true)}
        </div>
        {input("industry", true, "text", { maxLength: 120 })}
        <div className={styles.twoCols}>
          {select("business_stage", BUSINESS_STAGES, dict.stages, true)}
          {input("year_established", false, "text", { inputMode: "numeric", maxLength: 4 })}
        </div>
      </fieldset>

      <fieldset className={styles.fieldset}>
        <legend>{f.sections.b}</legend>
        <div className={styles.field}>
          {label("registration_type", true)}
          <select {...register("registration_type")} {...field("registration_type", true)}>
            {REGISTRATION_TYPES.map((v) => <option key={v} value={v}>{dict.regType[v]}</option>)}
          </select>
          {fieldError("registration_type")}
        </div>
        {regType === "formal" ? (
          <>
            <p className={styles.hint}>{f.formalHint}</p>
            {input("registration_authority", true, "text", { maxLength: 200 })}
            <div className={styles.twoCols}>
              {input("registration_number", true, "text", { maxLength: 80 })}
              {input("registration_date", false, "date")}
            </div>
          </>
        ) : (
          <>
            <p className={styles.hint}>{f.informalHint}</p>
            {area("registration_note")}
          </>
        )}
      </fieldset>

      <fieldset className={styles.fieldset}>
        <legend>{f.sections.c}</legend>
        {reference.regions.length === 0 ? (
          <p className={styles.hint} role="note">{f.locationEmpty}</p>
        ) : (
          <div className={styles.twoCols}>
            <div className={styles.field}>
              {label("region_id")}
              <select {...register("region_id")} {...field("region_id")}>
                <option value="">{f.select}</option>
                {reference.regions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
              {fieldError("region_id")}
            </div>
            <div className={styles.field}>
              {label("district_id")}
              <select {...register("district_id")} {...field("district_id")}>
                <option value="">{f.select}</option>
                {districts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
              {fieldError("district_id")}
            </div>
          </div>
        )}
        {input("village_ward", false, "text", { maxLength: 120 })}
        {area("physical_address", true)}
      </fieldset>

      <fieldset className={styles.fieldset}>
        <legend>{f.sections.d}</legend>
        <div className={styles.field}>
          {label("phone")}
          <div className={styles.phone}>
            <span aria-hidden="true">{f.phonePrefix}</span>
            <input type="tel" inputMode="numeric" maxLength={9} autoComplete="tel-national" {...register("phone")} {...field("phone")} />
          </div>
          {fieldError("phone")}
        </div>
        {input("email", false, "email", { autoComplete: "email" })}
        {input("website", false, "url", { placeholder: "https://" })}
      </fieldset>

      <fieldset className={styles.fieldset}>
        <legend>{f.sections.e}</legend>
        {area("main_products", true)}
        {area("target_customers")}
        <div className={styles.twoCols}>
          {input("number_of_employees", false, "text", { inputMode: "numeric", maxLength: 6 })}
          <div className={styles.field}>
            {label("value_chain_key")}
            {reference.valueChains.length === 0 ? (
              <p className={styles.hint}>{f.none}</p>
            ) : (
              <select {...register("value_chain_key")} {...field("value_chain_key")}>
                <option value="">{f.select}</option>
                {reference.valueChains.map((v) => <option key={v.key} value={v.key}>{lang === "sw" ? v.name_sw : v.name_en}</option>)}
              </select>
            )}
          </div>
        </div>
        {area("challenges")}
      </fieldset>

      <div aria-live="polite">{message && <p role={message.kind === "error" ? "alert" : "status"} className={message.kind === "ok" ? styles.msgOk : styles.msgError}>{message.text}</p>}</div>
      <div className={styles.formActions}>
        <button type="submit" className={styles.btnOutline} disabled={busy}>{busy ? f.saving : f.save}</button>
        <button type="button" className={styles.btnGold} disabled={busy} onClick={handleSubmit((v) => save(v, true))}>{busy ? f.saving : f.saveSubmit}</button>
      </div>
    </form>
  );
}

/** Maps a database error to a translated message key. */
function mapError(code: string | undefined, message: string): ErrKey {
  if (code === "PGRST202" || code === "42883") return "notAvailable";
  if (message.includes("not_a_member")) return "notMember";
  if (message.includes("locked_under_review") || message.includes("not_submittable")) return "locked";
  if (message.includes("incomplete")) return "incomplete";
  if (message.includes("district_region_mismatch")) return "districtMismatch";
  return "generic";
}
