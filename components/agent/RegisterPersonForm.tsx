"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { registerPersonAction } from "@/app/actions/agent";
import lg from "@/components/account/LoginContent.module.css";
import styles from "@/components/account/JoinContent.module.css";
import { Alert } from "@/components/forms/Alert";
import { CategoryStep } from "@/components/membership/join/CategoryStep";
import { IdentityLocationStep } from "@/components/membership/join/IdentityLocationStep";
import { PersonalStep } from "@/components/membership/join/PersonalStep";
import { WorkStep } from "@/components/membership/join/WorkStep";
import ui from "@/components/ui.module.css";
import { personPath } from "@/lib/agent/config";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { MEMBERSHIP_FEATURES } from "@/lib/membership/features";
import { createClient } from "@/lib/supabase/client";
import { createRegisterSchema, type RegisterValues } from "@/lib/validation/auth";
import { uploadPersonPhoto } from "./upload";

const EMPTY: RegisterValues = { fullName: "", dateOfBirth: "", idType: "", idNumber: "", photo: null, idDocument: null, gender: "", phone: "", email: "", region: "", district: "", ward: "", village: "", applicantType: "", applicantTypeOther: "", occupation: "", membershipCategory: "", password: "", confirmPassword: "", adult: false, consent: false, terms: false };

type Props = { lang: Locale; dict: Pick<Dictionary, "join" | "form" | "agent">; /** An administrator adds a member: email required, no agent link. */ staff?: { note: string; emailRequired: string } };

/**
 * The same registration fields and rules as Join, on one page, filled by an agent. No password is set and nothing is
 * kept in the browser. "Registered" and "application sent" are reported separately, each only when it really happened.
 */
export function RegisterPersonForm({ lang, dict, staff }: Props) {
  const a = dict.agent.register;
  const router = useRouter();
  const h = a.help;
  const join = useMemo<Dictionary["join"]>(() => ({
    ...dict.join,
    fields: { ...dict.join.fields, adult: h.adult },
    details: { ...dict.join.details, dobHelp: h.dob, photoHelp: h.photo, idHelp: h.id },
    work: { ...dict.join.work, occupationHelp: h.occupation },
    placeholders: { ...dict.join.placeholders, fullName: h.name, phone: h.phone, email: h.email },
  }), [dict.join, h]);
  const steps = { join, form: dict.form };
  const schema = useMemo(() => createRegisterSchema({ ...dict.join.errors, consentRequired: a.consentRequired }, { assisted: true }), [dict.join.errors, a.consentRequired]);
  const methods = useForm<RegisterValues>({ resolver: zodResolver(schema), defaultValues: EMPTY });
  const { handleSubmit, register, reset, formState: { errors, isSubmitting } } = methods;
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ personId: string; reference: string | null } | null>(null);

  const onSubmit = async ({ photo, ...values }: RegisterValues) => {
    setError(null);
    if (staff && !values.email.trim()) return setError(staff.emailRequired);
    const res = await registerPersonAction(values, !!staff).catch(() => ({ status: "error" as const }));
    if (res.status !== "ok") return setError(a.errors[res.status]);
    let reference: string | null = null;
    if (!MEMBERSHIP_FEATURES.photograph || (photo && (await uploadPersonPhoto(res.personId, photo, !!staff)))) {
      const application = { p_applicant_type: values.applicantType, p_applicant_type_other: values.applicantTypeOther || null, p_occupation: values.occupation || null, p_is_adult: values.adult };
      const sent = staff
        ? await createClient().rpc("admin_submit_application" as never, { p_user: res.personId, ...application } as never) as { data: unknown; error: unknown }
        : await createClient().rpc("agent_submit_application", { p_client: res.personId, ...application });
      if (!sent.error && typeof sent.data === "string") reference = sent.data;
    }
    setDone({ personId: res.personId, reference });
    router.refresh();
  };

  if (done) {
    return (
      <div className={styles.done}>
        <Alert kind={done.reference ? "success" : "error"}>{a.doneTitle}</Alert>
        <p>{done.reference ? <>{a.doneSent} <strong>{done.reference}</strong></> : a.doneNotSent}</p>
        {!staff && <Link href={`${personPath(lang, done.personId)}/dashboard`} className={lg.submit}>{a.open}</Link>}
        <button type="button" className={styles.back} onClick={() => { reset(EMPTY); setDone(null); }}>{a.another}</button>
      </div>
    );
  }

  return (
    <FormProvider {...methods}>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className={styles.form}>
        <p className={ui.hint}>{staff ? staff.note : a.noEmail}</p>
        <PersonalStep dict={steps} assisted />
        <IdentityLocationStep dict={steps} idDocumentUpload={false} />
        <WorkStep dict={steps} />
        <CategoryStep lang={lang} dict={steps} />
        <div className={ui.field}>
          <label className={ui.choice}><input type="checkbox" aria-invalid={errors.consent ? "true" : undefined} {...register("consent")} /><span>{a.consent}</span></label>
          {errors.consent && <p role="alert" className={lg.error}>{errors.consent.message}</p>}
          <p className={ui.hint}>{a.consentNote}</p>
        </div>
        {Object.keys(errors).length > 0 && <Alert kind="error">{a.errors.invalid}</Alert>}
        {error && <Alert kind="error">{error}</Alert>}
        <button type="submit" className={lg.submit} disabled={isSubmitting}>{isSubmitting ? a.sending : a.submit}</button>
      </form>
    </FormProvider>
  );
}
