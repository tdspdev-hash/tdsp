"use client";

import { useMemo, useState } from "react";
import { Eye, EyeOff, KeyRound, Shield } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { updatePassword, type AuthResult } from "@/lib/auth/client";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { createResetSchema, type ResetValues } from "@/lib/validation/auth";
import { Alert } from "@/components/forms/Alert";
import styles from "./Settings.module.css";

type Props = { dict: { reset: Dictionary["reset"]; form: Dictionary["form"]; s: Dictionary["portal"]["settingsPage"]["security"] } };

/** Changes the signed-in member's password with Supabase Auth (updateUser). The password is never stored, logged or kept in the page after saving. */
export function SecurityCard({ dict }: Props) {
  const { reset: r, form, s } = dict;
  const schema = useMemo(() => createResetSchema(r.errors), [r.errors]);
  const [result, setResult] = useState<AuthResult | null>(null);
  const [visible, setVisible] = useState(false);
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<ResetValues>({ resolver: zodResolver(schema), defaultValues: { password: "", confirmPassword: "" } });
  const field = (id: "password" | "confirmPassword", label: string) => (
    <div className={styles.field}>
      <label htmlFor={`st-${id}`}>{label}</label>
      <span className={styles.prefixed}>
        <input id={`st-${id}`} type={visible ? "text" : "password"} autoComplete="new-password" aria-invalid={errors[id] ? "true" : undefined} aria-describedby={errors[id] ? `st-${id}-error` : undefined} {...register(id)} />
        {id === "password" && <button type="button" className={styles.eye} aria-pressed={visible} aria-label={visible ? form.hidePassword : form.showPassword} onClick={() => setVisible((v) => !v)}>{visible ? <Eye size={20} aria-hidden="true" /> : <EyeOff size={20} aria-hidden="true" />}</button>}
      </span>
      {errors[id] && <p id={`st-${id}-error`} role="alert" className={styles.error}>{errors[id]?.message}</p>}
    </div>
  );
  return (
    <form noValidate className={styles.sideForm} onSubmit={handleSubmit(async (v) => { setResult(null); const res = await updatePassword(v.password); setResult(res); if (res.status === "ok") reset(); })}>
      <header className={styles.sideHead}><span className={styles.headIcon} aria-hidden="true"><Shield size={24} /></span><div><h2>{s.title}</h2><p>{s.intro}</p></div></header>
      <div className={styles.pwRow}>
        {field("password", s.newPassword)}
        {field("confirmPassword", s.confirm)}
        <button type="submit" className={styles.btnOutline} disabled={isSubmitting}><KeyRound size={18} aria-hidden="true" />{isSubmitting ? s.saving : s.submit}</button>
      </div>
      {result && <Alert kind={result.status === "ok" ? "success" : "error"}>{result.status === "ok" ? s.saved : result.status === "not_configured" ? form.notConfigured : form.genericError}</Alert>}
    </form>
  );
}
