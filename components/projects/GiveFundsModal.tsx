"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, HandCoins, Send, X } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { sendFundingInterestAction } from "@/app/actions/contact";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { siteConfig } from "@/lib/site-config";
import { NOTE_MAX, createFundingInterestSchema, type FundingInterestValues } from "@/lib/validation/funding-interest";
import styles from "./GiveFundsModal.module.css";

type Dict = Dictionary["projectsPage"]["funding"];
/** Browser clock, kept outside the component: it runs only in event handlers, never while rendering. */
const nowMs = () => performance.now();
type State = "idle" | "sending" | "sent" | "notSent" | "rate" | "fast";

/**
 * "Give Us Funds": a button that opens a window asking for name, email and mobile number. TDSP is emailed the details and
 * the supporter gets a thank-you email; nothing is stored and nothing is paid here. "Sent" is shown only when the mail
 * server accepted the message; otherwise the window says so and offers a pre-filled email to TDSP.
 */
export function GiveFundsModal({ lang, slug, title, d }: { lang: Locale; slug: string; title: string; d: Dict }) {
  const m = d.modal;
  const ref = useRef<HTMLDialogElement>(null);
  const [openedAt, setOpenedAt] = useState(0); // when the window opened: a form sent within 1.5 seconds is a program, not a person
  const [state, setState] = useState<State>("idle");
  const schema = useMemo(() => createFundingInterestSchema(m.errors), [m.errors]);
  const { register, handleSubmit, reset, formState: { errors } } = useForm<FundingInterestValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", email: "", phone: "", note: "", website: "" },
  });

  const open = () => { reset(); setState("idle"); ref.current?.showModal(); setOpenedAt(nowMs()); };
  const close = () => ref.current?.close();
  useEffect(() => { const dlg = ref.current; return () => { if (dlg?.open) dlg.close(); }; }, []);

  const onSubmit = async (v: FundingInterestValues) => {
    setState("sending");
    let status: Awaited<ReturnType<typeof sendFundingInterestAction>>["status"] = "failed";
    try {
      ({ status } = await sendFundingInterestAction(lang, { project: slug, name: v.name, email: v.email, phone: v.phone, note: v.note, website: v.website, elapsedMs: nowMs() - openedAt }));
    } catch { status = "failed"; }
    setState(status === "ok" ? "sent" : status === "rate_limited" ? "rate" : status === "too_fast" ? "fast" : "notSent");
  };
  const mailto = `mailto:${siteConfig.email}?subject=${encodeURIComponent(`${m.title}: ${title}`)}`;

  return (
    <>
      <button type="button" className={styles.trigger} onClick={open} data-testid="give-funds-open">
        <HandCoins size={20} aria-hidden="true" />
        {d.give}
      </button>
      <dialog ref={ref} className={styles.dialog} aria-labelledby="gf-title" onCancel={() => setState("idle")} data-testid="give-funds-dialog">
        <div className={styles.head}>
          <h2 id="gf-title" className={styles.title}>{m.title}</h2>
          <button type="button" className={styles.x} onClick={close} aria-label={m.close}><X size={20} aria-hidden="true" /></button>
        </div>
        {state === "sent" ? (
          <div className={styles.sent} role="status">
            <CheckCircle2 size={44} aria-hidden="true" />
            <h3>{m.sentTitle}</h3>
            <p>{m.sent}</p>
            <button type="button" className={styles.submit} onClick={close}>{m.close}</button>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} noValidate className={styles.form} inert={state === "sending"}>
            <p className={styles.intro}>{m.intro}</p>
            <p className={styles.project}><strong>{m.project}:</strong> {title}</p>
            <div className={styles.field}>
              <label htmlFor="gf-name">{m.name} <span aria-hidden="true">*</span><span className="srOnly"> ({m.required})</span></label>
              <input id="gf-name" autoComplete="name" className={styles.input} aria-invalid={errors.name ? "true" : undefined} aria-describedby={errors.name ? "gf-name-e" : undefined} {...register("name")} />
              {errors.name && <p id="gf-name-e" role="alert" className={styles.error}>{errors.name.message}</p>}
            </div>
            <div className={styles.field}>
              <label htmlFor="gf-email">{m.email} <span aria-hidden="true">*</span><span className="srOnly"> ({m.required})</span></label>
              <input id="gf-email" type="email" autoComplete="email" className={styles.input} aria-invalid={errors.email ? "true" : undefined} aria-describedby={errors.email ? "gf-email-e" : undefined} {...register("email")} />
              {errors.email && <p id="gf-email-e" role="alert" className={styles.error}>{errors.email.message}</p>}
            </div>
            <div className={styles.field}>
              <label htmlFor="gf-phone">{m.phone} <span aria-hidden="true">*</span><span className="srOnly"> ({m.required})</span></label>
              <div className={styles.phone}>
                <span className={styles.prefix} aria-hidden="true">+255</span>
                <input id="gf-phone" type="tel" inputMode="numeric" autoComplete="tel-national" className={styles.phoneInput} aria-invalid={errors.phone ? "true" : undefined} aria-describedby={errors.phone ? "gf-phone-e" : "gf-phone-h"} {...register("phone")} />
              </div>
              <p id="gf-phone-h" className={styles.hint}>{m.phoneHint}</p>
              {errors.phone && <p id="gf-phone-e" role="alert" className={styles.error}>{errors.phone.message}</p>}
            </div>
            <div className={styles.field}>
              <label htmlFor="gf-note">{m.note}</label>
              <textarea id="gf-note" rows={3} maxLength={NOTE_MAX} className={styles.input} {...register("note")} />
              {errors.note && <p role="alert" className={styles.error}>{errors.note.message}</p>}
            </div>
            <div aria-hidden="true" className={styles.trap}><label>Website<input tabIndex={-1} autoComplete="off" {...register("website")} /></label></div>
            {(state === "notSent" || state === "rate" || state === "fast") && (
              <p role="alert" className={styles.error}>
                {state === "rate" ? m.rate : state === "fast" ? m.fast : m.notSent}{" "}
                {state === "notSent" && <a href={mailto}>{m.mailTo}</a>}
              </p>
            )}
            <button type="submit" className={styles.submit} disabled={state === "sending"}>
              <Send size={18} aria-hidden="true" />
              {state === "sending" ? m.sending : m.send}
            </button>
          </form>
        )}
      </dialog>
    </>
  );
}
