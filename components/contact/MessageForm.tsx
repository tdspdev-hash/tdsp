"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { sendContactMessageAction } from "@/app/actions/contact";
import type { Locale } from "@/lib/i18n/config";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Mail, Send } from "lucide-react";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { MESSAGE_MAX, SUBJECT_KEYS, createContactSchema, type ContactValues } from "@/lib/validation/contact";
import { siteConfig } from "@/lib/site-config";
import { Alert } from "../forms/Alert";
import ui from "../ui.module.css";
import styles from "./ContactContent.module.css";

/** Browser clock helpers, kept outside the component: they run only in effects and event handlers, never while rendering. */
const nowMs = () => performance.now();

function Field({ id, label, error, required, children }: { id: string; label: string; error?: string; required: string; children: React.ReactNode }) {
  return (
    <div className={styles.field}>
      <label htmlFor={id}>
        {label} <span className={styles.star} aria-hidden="true">*</span>
        <span className="srOnly"> ({required})</span>
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} role="alert" className={ui.error}>
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * The contact form. Valid input is sent to TDSP by email through a server action (app/actions/contact.ts). "Sent" is
 * shown ONLY when the mail server accepted the message. In every other case (no mail service configured, a send error,
 * a limit) the form says nothing was sent and offers a pre-filled mailto link, so the visitor can write from their own
 * email. It never claims success it does not have.
 */
export function MessageForm({ lang, dict, subjectLabelFor, project }: { lang: Locale; dict: Dictionary["contactPage"]["form"]; subjectLabelFor: Record<string, string>; /** A published project the visitor came from ("Give Us Funds"). Shown read-only; the server looks the name up again before it is emailed. */ project?: { slug: string; title: string } }) {
  const schema = useMemo(() => createContactSchema(dict.errors), [dict.errors]);
  const [mailto, setMailto] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "sending" | "sent" | "notSent" | "rate" | "fast">("idle");
  const [receipt, setReceipt] = useState(false);
  const [openedAt, setOpenedAt] = useState<number | null>(null); // a form sent within two seconds of opening is a program, not a person (time on the page, so the device clock does not matter)
  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors },
  } = useForm<ContactValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", email: "", subject: project ? "fund" : "", message: "", website: "" },
  });
  const length = (useWatch({ control, name: "message" }) ?? "").length;
  useEffect(() => {
    const id = requestAnimationFrame(() => setOpenedAt(nowMs())); // when the form appeared on screen
    return () => cancelAnimationFrame(id);
  }, []);

  const sentRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (state === "sent") sentRef.current?.focus(); // keyboard and screen-reader users land on the confirmation
  }, [state]);

  const onSubmit = async (v: ContactValues & { website?: string }) => {
    const subject = `${subjectLabelFor[v.subject] ?? v.subject}`;
    const about = project && v.subject === "fund" ? `${dict.project}: ${project.title} (${project.slug})\n\n` : "";
    const body = `${about}${v.message}\n\n${v.name}\n${v.email}`;
    setMailto(`mailto:${siteConfig.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
    setState("sending");
    const began = nowMs();
    let status: Awaited<ReturnType<typeof sendContactMessageAction>>["status"] = "failed";
    let confirmed = false;
    try {
      ({ status, receipt: confirmed = false } = await sendContactMessageAction(lang, { name: v.name, email: v.email, subject: v.subject, message: v.message, website: v.website, elapsedMs: openedAt === null ? 0 : nowMs() - openedAt, project: v.subject === "fund" ? project?.slug : undefined }));
    } catch {
      status = "failed";
    }
    const rest = 600 - (nowMs() - began); // keep the loader on screen long enough to be seen, not a flash
    if (rest > 0) await new Promise((r) => setTimeout(r, rest));
    if (status === "ok") { setMailto(null); setReceipt(confirmed); setState("sent"); reset(); return; }
    setState(status === "rate_limited" ? "rate" : status === "too_fast" ? "fast" : "notSent");
  };

  if (state === "sent") {
    return (
      <div className={styles.sentPanel} role="status">
        <span className={styles.sentIcon} aria-hidden="true"><CheckCircle2 size={46} /></span>
        <h3 ref={sentRef} tabIndex={-1} className={styles.sentTitle}>{dict.sentTitle}</h3>
        <p>{dict.sent}</p>
        {receipt && <p>{dict.receipt}</p>}
        <button type="button" className={styles.mailLink} onClick={() => setState("idle")}>
          <Send size={20} aria-hidden="true" />
          {dict.sendAnother}
        </button>
      </div>
    );
  }

  return (
    <div className={styles.formWrap} aria-busy={state === "sending"}>
    <form onSubmit={handleSubmit(onSubmit)} noValidate className={styles.form} inert={state === "sending"}>
      <div className={styles.row2}>
        <Field required={dict.required} id="mw-name" label={dict.name} error={errors.name?.message}>
          <input id="mw-name" autoComplete="name" placeholder={dict.namePlaceholder} className={`${styles.input} ${errors.name ? ui.inputInvalid : ""}`} aria-invalid={errors.name ? "true" : undefined} aria-describedby={errors.name ? "mw-name-error" : undefined} {...register("name")} />
        </Field>
        <Field required={dict.required} id="mw-email" label={dict.email} error={errors.email?.message}>
          <input id="mw-email" type="email" inputMode="email" autoComplete="email" placeholder={dict.emailPlaceholder} className={`${styles.input} ${errors.email ? ui.inputInvalid : ""}`} aria-invalid={errors.email ? "true" : undefined} aria-describedby={errors.email ? "mw-email-error" : undefined} {...register("email")} />
        </Field>
      </div>
      {project && (
        <p className={styles.projectLine} data-testid="contact-project">
          <strong>{dict.project}:</strong> {project.title} <span>({project.slug})</span>
          <small>{dict.projectNote}</small>
        </p>
      )}
      <Field required={dict.required} id="mw-subject" label={dict.subject} error={errors.subject?.message}>
        <select id="mw-subject" className={`${styles.input} ${styles.select} ${errors.subject ? ui.inputInvalid : ""}`} aria-invalid={errors.subject ? "true" : undefined} aria-describedby={errors.subject ? "mw-subject-error" : undefined} {...register("subject")}>
          <option value="">{dict.subjectPlaceholder}</option>
          {SUBJECT_KEYS.map((k) => (
            <option key={k} value={k}>{dict.subjects[k]}</option>
          ))}
        </select>
      </Field>
      <Field required={dict.required} id="mw-message" label={dict.message} error={errors.message?.message}>
        <textarea id="mw-message" placeholder={dict.messagePlaceholder} className={`${styles.input} ${styles.textarea} ${errors.message ? ui.inputInvalid : ""}`} aria-invalid={errors.message ? "true" : undefined} aria-describedby={errors.message ? "mw-message-error" : undefined} {...register("message")} />
        <p className={`${styles.counter} ${length > MESSAGE_MAX ? styles.counterOver : ""}`} aria-live="polite">
          {length} / {MESSAGE_MAX}
        </p>
      </Field>

      <div className={styles.trap} aria-hidden="true">
        <label htmlFor="mw-website">Website</label>
        <input id="mw-website" type="text" tabIndex={-1} autoComplete="off" {...register("website")} />
      </div>

      <button type="submit" className={styles.submit} disabled={state === "sending"}>
        <Send size={22} aria-hidden="true" />
        {dict.submit}
      </button>

      <div>
        {state === "rate" && <Alert kind="error">{dict.rateLimited}</Alert>}
        {state === "fast" && <Alert kind="error">{dict.tooFast}</Alert>}
      </div>
      {state === "notSent" && mailto && (
        <div className={styles.notSent}>
          <Alert kind="error">
            <strong>{dict.notSentTitle}.</strong> {dict.notSent}
          </Alert>
          <a href={mailto} className={styles.mailLink}>
            <Mail size={20} aria-hidden="true" />
            {dict.openEmail}
          </a>
        </div>
      )}
    </form>
    {state === "sending" && (
      <div className={styles.loading} role="status">
        <span className={styles.spinner} aria-hidden="true" />
        <span>{dict.sending}</span>
      </div>
    )}
    </div>
  );
}
