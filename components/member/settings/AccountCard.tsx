"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Save, Undo2, Upload, UserRound } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { updateProfile, type AuthResult } from "@/lib/auth/client";
import type { Profile } from "@/lib/data/profile";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { AREA_KEYS, GENDER_KEYS, createProfileSchema, type ProfileValues } from "@/lib/validation/auth";
import { Alert } from "@/components/forms/Alert";
import { Avatar } from "../Avatar";
import styles from "./Settings.module.css";

type Props = {
  userId: string;
  email: string;
  profile: Profile;
  /** The member's own photo (initials when absent) and where to change it. */
  avatarUrl: string | null;
  photoHref: string;
  dict: { join: Dictionary["join"]; form: Dictionary["form"]; profile: Dictionary["accountPage"]["member"]["profile"]; s: Dictionary["portal"]["settingsPage"]["account"] };
};

/**
 * The member's own profile. Saves through the same updateProfile() as My Profile (Row Level Security allows the caller's own
 * row only) and reports success only after a row was really updated. The photo is changed on My Profile, the one upload place.
 */
export function AccountCard({ userId, email, profile, avatarUrl, photoHref, dict }: Props) {
  const { join, form, s } = dict;
  const router = useRouter();
  const schema = useMemo(() => createProfileSchema({ ...join.errors, fullNameRequired: dict.profile.fullNameRequired }), [join.errors, dict.profile.fullNameRequired]);
  const [result, setResult] = useState<AuthResult | null>(null);
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<ProfileValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: profile.full_name, phone: profile.phone?.replace(/^\+255/, "") ?? "", gender: GENDER_KEYS.find((k) => k === profile.gender) ?? "",
      region: profile.region ?? "", district: profile.district ?? "", ward: profile.ward ?? "", village: profile.village ?? "", occupation: profile.occupation ?? "",
      areas: AREA_KEYS.filter((k) => profile.participation_areas.includes(k)),
    },
  });
  const onSubmit = async (values: ProfileValues) => {
    setResult(null);
    const res = await updateProfile(userId, values);
    setResult(res);
    if (res.status === "ok") { reset(values); router.refresh(); }
  };
  const star = <span className={styles.star} aria-hidden="true">*</span>;
  const err = (id: keyof ProfileValues) => errors[id] && <p id={`st-${id}-error`} role="alert" className={styles.error}>{errors[id]?.message as string}</p>;
  const a = (id: keyof ProfileValues) => ({ id: `st-${id}`, "aria-invalid": errors[id] ? ("true" as const) : undefined, "aria-describedby": errors[id] ? `st-${id}-error` : undefined });

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className={styles.accountForm}>
      <header className={styles.cardHead}>
        <span className={styles.headIcon} aria-hidden="true"><UserRound size={24} /></span>
        <div><h2>{s.title}</h2><p>{s.intro}</p></div>
      </header>

      <div className={styles.photo}>
        <Avatar name={profile.full_name} src={avatarUrl} className={styles.avatar} />
        <div className={styles.photoText}>
          <strong>{s.photoTitle}</strong>
          <span>{s.photoHint}</span>
          <Link href={photoHref} className={styles.btnOutline}><Upload size={18} aria-hidden="true" />{s.upload}</Link>
        </div>
      </div>

      <div className={styles.fields}>
        <div className={`${styles.field} ${styles.f_name}`}>
          <label htmlFor="st-fullName">{dict.profile.fullName} {star}</label>
          <input {...a("fullName")} maxLength={200} autoComplete="name" {...register("fullName")} />{err("fullName")}
        </div>
        <div className={`${styles.field} ${styles.f_phone}`}>
          <label htmlFor="st-phone">{join.fields.phone} {star}</label>
          <span className={styles.prefixed}><span title={join.hints.countryCode}>+255</span><input {...a("phone")} type="tel" inputMode="tel" autoComplete="tel-national" {...register("phone")} /></span>{err("phone")}
        </div>
        <div className={`${styles.field} ${styles.f_email}`}>
          <label htmlFor="st-email">{s.email}</label>
          <input id="st-email" type="email" value={email} readOnly aria-describedby="st-email-note" />
          <small id="st-email-note" className={styles.hint}>{s.emailNote}</small>
        </div>
        <div className={`${styles.field} ${styles.f_gender}`}>
          <label htmlFor="st-gender">{join.fields.gender}</label>
          <select {...a("gender")} {...register("gender")}>
            <option value="">—</option>
            {GENDER_KEYS.map((k) => <option key={k} value={k}>{join.gender[k]}</option>)}
          </select>
        </div>
        {(["region", "district", "ward", "village"] as const).map((id) => (
          <div key={id} className={`${styles.field} ${styles[`f_${id}`]}`}>
            <label htmlFor={`st-${id}`}>{join.fields[id]} {id !== "village" && star}</label>
            <input {...a(id)} maxLength={100} {...register(id)} />{err(id)}
          </div>
        ))}
        <div className={`${styles.field} ${styles.f_occupation}`}>
          <label htmlFor="st-occupation">{join.fields.occupation}</label>
          <input {...a("occupation")} maxLength={200} {...register("occupation")} />
        </div>
        <fieldset className={`${styles.field} ${styles.f_areas}`}>
          <legend>{s.areas}</legend>
          <div className={styles.chips}>{AREA_KEYS.map((k) => <label key={k} className={styles.chip}><input type="checkbox" value={k} {...register("areas")} /><span>{join.areas[k]}</span></label>)}</div>
        </fieldset>
      </div>

      {result && <div className={styles.result}><Alert kind={result.status === "ok" ? "success" : "error"}>{result.status === "ok" ? dict.profile.saved : result.status === "not_configured" ? form.notConfigured : form.genericError}</Alert></div>}
      <div className={styles.actions}>
        <button type="submit" className={styles.btnSolid} disabled={isSubmitting}><Save size={18} aria-hidden="true" />{isSubmitting ? form.sending : s.save}</button>
        <button type="button" className={styles.btnGhost} disabled={isSubmitting} onClick={() => { reset(); setResult(null); }}><Undo2 size={18} aria-hidden="true" />{s.discard}</button>
      </div>
    </form>
  );
}
