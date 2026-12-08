"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Mail, Send } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { requestPasswordReset, resetPasswordWithCode, type AuthResult } from "@/lib/auth/client";
import { createForgotSchema, type ForgotValues } from "@/lib/validation/auth";
import { Alert } from "../forms/Alert";
import { OtpForm } from "./OtpForm";
import lg from "./LoginContent.module.css";
import styles from "./ForgotContent.module.css";

type Props = { lang: Locale; dict: Pick<Dictionary, "forgot" | "form" | "otp" | "reset"> };

/**
 * Password-recovery request. Without a connected Supabase project it reports
 * "not connected" and never says an email was sent. When connected, the reply is
 * the same neutral message whether or not the address has an account.
 * The emailed 6-digit code is entered on this page (OtpForm); a correct code signs the person in for recovery and opens /[lang]/reset-password.
 */
export function ForgotForm({ lang, dict }: Props) {
  const { forgot, form } = dict;
  const schema = useMemo(() => createForgotSchema(forgot.errors), [forgot.errors]);
  const [result, setResult] = useState<AuthResult | null>(null);
  const [codeEmail, setCodeEmail] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotValues>({ resolver: zodResolver(schema), defaultValues: { email: "" } });

  const feedback =
    result?.status === "not_configured"
      ? { kind: "error" as const, text: form.notConfigured }
      : result?.status === "rate_limited"
        ? { kind: "error" as const, text: form.rateLimited }
        : result?.status === "error"
        ? { kind: "error" as const, text: form.genericError }
        : result?.status === "ok"
          ? { kind: "success" as const, text: forgot.sent }
          : null;

  if (done) {
    return (
      <div className={lg.form}>
        <Alert kind="success">{dict.reset.success}</Alert>
        <Link href={`/${lang}/login`} className={lg.submit}>{dict.reset.loginLink}</Link>
      </div>
    );
  }

  if (codeEmail) {
    return (
      <OtpForm
        dict={dict}
        email={codeEmail}
        purpose="recovery"
        newPassword={{ dict: dict.reset }}
        onVerify={(code, password) => resetPasswordWithCode(codeEmail, code, password ?? "")}
        onResend={() => requestPasswordReset(codeEmail, lang)}
        onVerified={() => setDone(true)}
        onChangeEmail={() => setCodeEmail(null)}
      />
    );
  }

  return (
    <form
      noValidate
      className={lg.form}
      onSubmit={handleSubmit(async (v) => {
        setResult(null);
        const res = await requestPasswordReset(v.email, lang);
        // Same screen whether or not the address has an account: the reply never reveals that.
        if (res.status === "ok") { setCodeEmail(v.email); return; }
        setResult(res);
      })}
    >
      <div className={lg.field}>
        <label htmlFor="email">
          {forgot.emailLabel} <span className={lg.star} aria-hidden="true">*</span>
        </label>
        <span className={`${lg.control} ${errors.email ? lg.invalid : ""}`}>
          <Mail size={22} aria-hidden="true" />
          <input id="email" type="email" inputMode="email" autoComplete="email" placeholder={forgot.emailPlaceholder} aria-required="true" aria-invalid={errors.email ? "true" : undefined} aria-describedby={errors.email ? "email-error" : undefined} {...register("email")} />
        </span>
        {errors.email && <p id="email-error" role="alert" className={lg.error}>{errors.email.message}</p>}
      </div>

      {feedback && <Alert kind={feedback.kind}>{feedback.text}</Alert>}

      <button type="submit" className={lg.submit} disabled={isSubmitting}>
        <Send size={24} aria-hidden="true" />
        {isSubmitting ? form.sending : forgot.submit}
      </button>

      <p className={styles.back}>
        <Link href={`/${lang}/login`}>
          <ArrowLeft size={22} aria-hidden="true" />
          {forgot.back}
        </Link>
      </p>
    </form>
  );
}
