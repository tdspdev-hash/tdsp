"use client";

import { useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { CalendarDays, Camera, Eye, EyeOff, Lock, Mail, Phone, User } from "lucide-react";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { DOB_MIN, todayIso } from "@/lib/membership/dob";
import { MEMBERSHIP_FEATURES } from "@/lib/membership/features";
import { REGISTER_GENDER_KEYS, type RegisterValues } from "@/lib/validation/auth";
import ui from "../../ui.module.css";
import lg from "../../account/LoginContent.module.css";
import styles from "./Join.module.css";
import { InactiveSection } from "./InactiveSection";
import { JoinField } from "./JoinField";
import { PhotoUpload } from "./PhotoUpload";

type Props = { dict: Pick<Dictionary, "join" | "form">; /** An agent fills this for someone: email optional, no password. */ assisted?: boolean };
const join_dict = (join: Dictionary["join"]) => ({ details: join.details, errors: join.errors });

/** Step 1: name, gender, phone, email and password. Date of birth and photograph are inactive until TDSP decides (D22, D24). */
export function PersonalStep({ dict: { join, form }, assisted = false }: Props) {
  const { register, setValue, control, formState: { errors } } = useFormContext<RegisterValues>();
  const photo = useWatch({ control, name: "photo" });
  const [show, setShow] = useState({ pw: false, pw2: false });
  const eye = (key: "pw" | "pw2") => (
    <button type="button" className={lg.eye} aria-pressed={show[key]} aria-label={show[key] ? form.hidePassword : form.showPassword} onClick={() => setShow((s) => ({ ...s, [key]: !s[key] }))}>
      {show[key] ? <Eye size={22} aria-hidden="true" /> : <EyeOff size={22} aria-hidden="true" />}
    </button>
  );
  return (
    <div className={styles.fields}>
      <div className={styles.full}>
        <JoinField id="fullName" label={join.fields.fullName} icon={<User size={22} aria-hidden="true" />}>
          {(a) => <input {...a} autoComplete="name" placeholder={join.placeholders.fullName} {...register("fullName")} />}
        </JoinField>
      </div>
      <div className={`${ui.field} ${styles.full}`} role="radiogroup" aria-label={join.fields.gender} aria-required="true">
        <span className={ui.label}>{join.fields.gender} <span className={lg.star} aria-hidden="true">*</span></span>
        <div className={ui.choices}>
          {REGISTER_GENDER_KEYS.map((key) => (
            <label key={key} className={ui.choice}><input type="radio" value={key} {...register("gender")} /><span>{join.gender[key]}</span></label>
          ))}
        </div>
        {errors.gender && <p role="alert" className={lg.error}>{errors.gender.message}</p>}
      </div>
      {MEMBERSHIP_FEATURES.dateOfBirth ? (
        <div className={styles.full}>
          <JoinField id="dateOfBirth" label={join.details.dobLabel} icon={<CalendarDays size={22} aria-hidden="true" />} help={join.details.dobHelp}>
            {(a) => <input {...a} type="date" min={DOB_MIN} max={todayIso()} autoComplete="bday" {...register("dateOfBirth")} />}
          </JoinField>
        </div>
      ) : (
        <div className={styles.full}>
          <InactiveSection Icon={CalendarDays} label={join.inactive.dob} note={join.inactive.note} badge={join.inactive.badge} />
        </div>
      )}
      <div className={styles.full}>
        <JoinField id="phone" label={join.fields.phone} icon={<Phone size={22} aria-hidden="true" />} help={join.hints.countryCode}>
          {(a) => (
            <>
              <span className={styles.prefix} title={join.hints.countryCode}>+255</span>
              <input {...a} type="tel" inputMode="tel" autoComplete="tel-national" placeholder={join.placeholders.phone} {...register("phone")} />
            </>
          )}
        </JoinField>
      </div>
      <div className={styles.full}>
        <JoinField id="email" label={join.fields.email} optional={assisted ? form.optional : undefined} icon={<Mail size={22} aria-hidden="true" />}>
          {(a) => <input {...a} type="email" inputMode="email" autoComplete="email" placeholder={join.placeholders.email} {...register("email")} />}
        </JoinField>
      </div>
      {!assisted && (
        <>
        <JoinField id="password" label={join.fields.password} icon={<Lock size={22} aria-hidden="true" />}>
          {(a) => (<><input {...a} type={show.pw ? "text" : "password"} autoComplete="new-password" placeholder={join.placeholders.password} {...register("password")} />{eye("pw")}</>)}
        </JoinField>
        <JoinField id="confirmPassword" label={join.fields.confirmPassword} icon={<Lock size={22} aria-hidden="true" />}>
          {(a) => (<><input {...a} type={show.pw2 ? "text" : "password"} autoComplete="new-password" placeholder={join.placeholders.confirmPassword} {...register("confirmPassword")} />{eye("pw2")}</>)}
        </JoinField>
        </>
      )}
      {MEMBERSHIP_FEATURES.photograph ? (
        <div className={`${ui.field} ${styles.full}`}>
          <span className={ui.label} id="photo-label">{join.details.photoLabel} <span className={lg.star} aria-hidden="true">*</span></span>
          <p className={ui.hint}>{join.details.photoHelp}</p>
          <PhotoUpload id="photo" file={photo ?? null} onChange={(f) => setValue("photo", f, { shouldValidate: true })} dict={join_dict(join)} error={errors.photo?.message as string | undefined} />
          {!assisted && <p className={ui.hint}>{join.details.pending}</p>}
        </div>
      ) : (
        <div className={styles.full}>
          <InactiveSection Icon={Camera} label={join.inactive.photo} note={join.inactive.note} badge={join.inactive.badge} />
        </div>
      )}
    </div>
  );
}
