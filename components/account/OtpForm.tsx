"use client";

import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff, KeyRound, Lock, RefreshCw } from "lucide-react";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import type { AuthResult } from "@/lib/auth/client";
import { Alert } from "../forms/Alert";
import lg from "./LoginContent.module.css";
import styles from "./OtpForm.module.css";

export const OTP_LENGTH = 6;
export const RESEND_SECONDS = 60;

type Props = {
  dict: Pick<Dictionary, "otp" | "form">;
  email: string;
  /** Signup and sign-in-before-verification use the sign-up wording; recovery has its own. */
  purpose: "signup" | "recovery";
  /** Checks the code (and, for password recovery, sets the new password). Resolve "ok" to continue. */
  onVerify: (code: string, newPassword?: string) => Promise<AuthResult>;
  /** Password recovery: also asks for a new password, sent together with the code. */
  newPassword?: { dict: Dictionary["reset"] };
  /** Sends a fresh code. */
  onResend: () => Promise<AuthResult>;
  onVerified: (result: AuthResult) => void;
  /** Lets the person go back and fix a mistyped email. */
  onChangeEmail?: () => void;
  /** Start the resend countdown straight away (a code was just sent) or let them request one now. */
  codeJustSent?: boolean;
};

type Values = { code: string; password?: string; confirmPassword?: string };

/**
 * The 6-digit email code step (OTP) shared by sign-up, sign-in before verification and password recovery.
 * It never claims success on its own: "verified" is reported only after Supabase accepts the code.
 */
export function OtpForm({ dict, email, purpose, onVerify, newPassword, onResend, onVerified, onChangeEmail, codeJustSent = true }: Props) {
  const { otp, form } = dict;
  const codeField = z.string().min(1, otp.errors.required).regex(new RegExp(`^\\d{${OTP_LENGTH}}$`), otp.errors.format);
  const schema = newPassword
    ? z.object({ code: codeField, password: z.string().min(8, newPassword.dict.errors.passwordShort), confirmPassword: z.string() })
        .refine((v) => v.password === v.confirmPassword, { path: ["confirmPassword"], message: newPassword.dict.errors.passwordMismatch })
    : z.object({ code: codeField });
  const [showPassword, setShowPassword] = useState(false);
  const { register, handleSubmit, setValue, setFocus, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(schema) as never, defaultValues: { code: "", password: "", confirmPassword: "" } });
  const [feedback, setFeedback] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [wait, setWait] = useState(codeJustSent ? RESEND_SECONDS : 0);
  const [sentOnce, setSentOnce] = useState(codeJustSent); // false until a code has really been sent: the page never claims one was
  const [sending, setSending] = useState(false);
  const codeProps = register("code");

  useEffect(() => { setFocus("code"); }, [setFocus]);
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const message = useCallback((r: AuthResult) => {
    switch (r.status) {
      case "invalid_code": return otp.errors.invalid;
      case "rate_limited": return otp.errors.rateLimited;
      case "not_configured": return form.notConfigured;
      default: return otp.errors.generic;
    }
  }, [otp, form]);

  const submit = async (v: Values) => {
    setFeedback(null);
    const r = await onVerify(v.code, v.password);
    if (r.status === "ok") { onVerified(r); return; }
    setFeedback({ kind: "error", text: message(r) });
    if (r.status === "invalid_code") { setValue("code", ""); setFocus("code"); }
  };

  const resend = async () => {
    setFeedback(null);
    setSending(true);
    const r = await onResend();
    setSending(false);
    if (r.status === "ok") { setSentOnce(true); setWait(RESEND_SECONDS); setFeedback({ kind: "success", text: otp.resent }); return; }
    setFeedback({ kind: "error", text: r.status === "rate_limited" ? otp.errors.rateLimited : r.status === "not_configured" ? form.notConfigured : otp.errors.resendFailed });
  };

  const intro = (purpose === "recovery" ? otp.textRecovery : otp.text).replace("{email}", email);

  if (!sentOnce) {
    return (
      <div className={lg.form} role="group" aria-labelledby="otp-title">
        <h2 id="otp-title" className={styles.title}>{otp.title}</h2>
        <p className={styles.text}>{otp.notSent.replace("{email}", email)}</p>
        {feedback && <Alert kind={feedback.kind}>{feedback.text}</Alert>}
        <button type="button" className={lg.submit} onClick={resend} disabled={sending}>
          <KeyRound size={24} aria-hidden="true" />
          {sending ? otp.resending : otp.sendCode}
        </button>
      </div>
    );
  }

  return (
    <form noValidate className={lg.form} onSubmit={handleSubmit(submit)} aria-labelledby="otp-title">
      <h2 id="otp-title" className={styles.title}>{purpose === "recovery" ? otp.titleRecovery : otp.title}</h2>
      <p className={styles.text}>{intro}</p>

      <div className={lg.field}>
        <label htmlFor="otp-code">{otp.label} <span className={lg.star} aria-hidden="true">*</span></label>
        <span className={`${lg.control} ${errors.code ? lg.invalid : ""}`}>
          <KeyRound size={22} aria-hidden="true" />
          <input
            id="otp-code"
            className={styles.code}
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={OTP_LENGTH}
            placeholder={otp.placeholder}
            aria-required="true"
            aria-invalid={errors.code ? "true" : undefined}
            aria-describedby={errors.code ? "otp-error" : undefined}
            {...codeProps}
            onChange={(e) => { e.target.value = e.target.value.replace(/\D/g, "").slice(0, OTP_LENGTH); void codeProps.onChange(e); }}
          />
        </span>
        {errors.code && <p id="otp-error" role="alert" className={lg.error}>{errors.code.message}</p>}
      </div>

      {newPassword && (["password", "confirmPassword"] as const).map((id) => (
        <div className={lg.field} key={id}>
          <label htmlFor={`otp-${id}`}>{id === "password" ? newPassword.dict.passwordLabel : newPassword.dict.confirmLabel} <span className={lg.star} aria-hidden="true">*</span></label>
          <span className={`${lg.control} ${errors[id] ? lg.invalid : ""}`}>
            <Lock size={22} aria-hidden="true" />
            <input id={`otp-${id}`} type={showPassword ? "text" : "password"} autoComplete="new-password" placeholder={id === "password" ? newPassword.dict.passwordPlaceholder : newPassword.dict.confirmPlaceholder} aria-required="true" aria-invalid={errors[id] ? "true" : undefined} aria-describedby={errors[id] ? `otp-${id}-error` : undefined} {...register(id)} />
            {id === "password" && (
              <button type="button" className={lg.eye} aria-pressed={showPassword} aria-label={showPassword ? form.hidePassword : form.showPassword} onClick={() => setShowPassword((v) => !v)}>
                {showPassword ? <Eye size={22} aria-hidden="true" /> : <EyeOff size={22} aria-hidden="true" />}
              </button>
            )}
          </span>
          {errors[id] && <p id={`otp-${id}-error`} role="alert" className={lg.error}>{errors[id]?.message}</p>}
        </div>
      ))}

      {feedback && <Alert kind={feedback.kind}>{feedback.text}</Alert>}

      <button type="submit" className={lg.submit} disabled={isSubmitting}>
        {newPassword ? <Lock size={24} aria-hidden="true" /> : <KeyRound size={24} aria-hidden="true" />}
        {isSubmitting ? otp.verifying : newPassword ? newPassword.dict.submit : otp.verify}
      </button>

      <div className={styles.secondary}>
        <button type="button" className={styles.link} onClick={resend} disabled={wait > 0 || sending}>
          <RefreshCw size={18} aria-hidden="true" />
          {sending ? otp.resending : wait > 0 ? otp.resendWait.replace("{s}", String(wait)) : otp.resend}
        </button>
        {onChangeEmail && <button type="button" className={styles.link} onClick={onChangeEmail}>{otp.changeEmail}</button>}
      </div>
    </form>
  );
}
