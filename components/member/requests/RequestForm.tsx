"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ENTITLEMENT_FOR_TYPE, type ServiceType } from "@/lib/service-requests/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import styles from "./Requests.module.css";

type Dict = Dictionary["portal"]["requestsPage"];
type Props = { open: boolean; onClose: () => void; allowed: ServiceType[]; demo: boolean; dict: Dict; /** Set when an agent asks on an assigned person's behalf. */ clientId?: string };

/** Validation mirrors the database function (3-150 character subject, 2000 character details). The database stays the authority. */
export function validateRequest(v: { type: string; subject: string; description: string }, allowed: readonly ServiceType[]) {
  const e: Partial<Record<"type" | "subject" | "description", "type" | "notAllowed" | "subjectShort" | "subjectLong" | "descLong">> = {};
  if (!v.type) e.type = "type";
  else if (!allowed.includes(v.type as ServiceType)) e.type = "notAllowed";
  const len = v.subject.trim().length;
  if (len < 3) e.subject = "subjectShort";
  else if (len > 150) e.subject = "subjectLong";
  if (v.description.length > 2000) e.description = "descLong";
  return e;
}

export function RequestForm({ open, onClose, allowed, demo, dict, clientId }: Props) {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const [v, setV] = useState({ type: "", subject: "", description: "" });
  const [errors, setErrors] = useState<ReturnType<typeof validateRequest>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const f = dict.form;

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const close = () => {
    setMessage(null);
    setErrors({});
    onClose();
  };

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    setMessage(null);
    const e = validateRequest(v, allowed);
    setErrors(e);
    if (Object.keys(e).length) return;
    if (demo) return setMessage({ kind: "ok", text: f.demoSuccess }); // demo mode never creates a request
    setBusy(true);
    const args = { p_service_type: v.type, p_subject: v.subject.trim(), p_description: v.description.trim() || null };
    const supabase = createClient();
    const { data, error } = clientId ? await supabase.rpc("agent_submit_service_request", { p_client: clientId, ...args }) : await supabase.rpc("submit_service_request", args);
    setBusy(false);
    if (error) {
      const m = error.message ?? "";
      const text = ["PGRST202", "42883"].includes(error.code ?? "") ? f.errors.notAvailable : m.includes("not_a_member") || m.includes("not_entitled") ? f.errors.notAllowed : m.includes("rate_limited") ? f.errors.rateLimited : f.errors.generic;
      return setMessage({ kind: "error", text });
    }
    const ref = (Array.isArray(data) ? data[0]?.reference : null) ?? "";
    setMessage({ kind: "ok", text: f.success.replace("{ref}", ref) });
    setV({ type: "", subject: "", description: "" });
    router.refresh();
  }

  return (
    <dialog ref={ref} className={styles.dialog} aria-labelledby="rq-form-title" onCancel={(e) => { e.preventDefault(); close(); }} onClick={(e) => { if (e.target === ref.current) close(); }}>
      <form className={styles.form} onSubmit={submit} noValidate>
        <div className={styles.formHead}>
          <h2 id="rq-form-title">{f.title}</h2>
          <button type="button" className={styles.iconBtn} onClick={close} aria-label={f.close}><X size={22} aria-hidden="true" /></button>
        </div>
        <p className={styles.formIntro}>{f.intro}</p>

        <div className={styles.field}>
          <label htmlFor="rq-f-type">{f.type}</label>
          <select id="rq-f-type" value={v.type} onChange={(e) => setV({ ...v, type: e.target.value })} aria-invalid={Boolean(errors.type)} aria-describedby={errors.type ? "rq-e-type" : undefined}>
            <option value="">{f.typePlaceholder}</option>
            {allowed.map((t) => <option key={t} value={t} data-entitlement={ENTITLEMENT_FOR_TYPE[t]}>{dict.types[t]}</option>)}
          </select>
          {errors.type && <small id="rq-e-type" role="alert">{f.errors[errors.type]}</small>}
        </div>
        <div className={styles.field}>
          <label htmlFor="rq-f-subject">{f.subject}</label>
          <input id="rq-f-subject" value={v.subject} maxLength={200} onChange={(e) => setV({ ...v, subject: e.target.value })} aria-invalid={Boolean(errors.subject)} aria-describedby={errors.subject ? "rq-e-subject" : undefined} />
          {errors.subject && <small id="rq-e-subject" role="alert">{f.errors[errors.subject]}</small>}
        </div>
        <div className={styles.field}>
          <label htmlFor="rq-f-desc">{f.description} <em>{f.optional}</em></label>
          <textarea id="rq-f-desc" rows={4} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} aria-invalid={Boolean(errors.description)} aria-describedby={errors.description ? "rq-e-desc" : undefined} />
          {errors.description && <small id="rq-e-desc" role="alert">{f.errors[errors.description]}</small>}
        </div>

        {message && <p role={message.kind === "error" ? "alert" : "status"} className={message.kind === "error" ? styles.msgError : styles.msgOk}>{message.text}</p>}
        <div className={styles.formActions}>
          <button type="button" className={styles.btnOutline} onClick={close}>{f.cancel}</button>
          <button type="submit" className={styles.btnGold} disabled={busy}>{busy ? f.sending : f.submit}</button>
        </div>
      </form>
    </dialog>
  );
}
