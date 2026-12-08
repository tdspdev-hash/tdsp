"use client";

import { useRef, useState } from "react";
import { X } from "lucide-react";
import type { JobsDict } from "./JobCard";
import styles from "./Jobs.module.css";

type Errors = Partial<Record<"name" | "phone" | "email", string>>;

/**
 * Demonstration application. Collects nothing beyond this page: no request, no storage, no CV upload. Shown only
 * while a vacancy has no verified employer link. A Supabase-backed submit would replace `onSubmit`'s success branch.
 */
export function DemoApply({ dict, vacancy, trigger, className }: { dict: JobsDict; vacancy: string; trigger: string; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [done, setDone] = useState(false);
  const f = dict.applyForm;
  const open = () => { setDone(false); setErrors({}); ref.current?.showModal(); };
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const v = new FormData(e.currentTarget);
    const name = String(v.get("name") ?? "").trim(), phone = String(v.get("phone") ?? "").replace(/[\s+()-]/g, ""), email = String(v.get("email") ?? "").trim();
    const next: Errors = {};
    if (name.length < 3) next.name = f.errName;
    if (!/^\d{9,12}$/.test(phone)) next.phone = f.errPhone;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) next.email = f.errEmail;
    setErrors(next);
    if (Object.keys(next).length === 0) setDone(true);
  };
  return (
    <div className={styles.applyBox}>
      <p className={styles.pending} role="note">{dict.applyPending}</p>
      <button type="button" className={className ?? styles.btnGold} onClick={open}>{trigger}</button>
      <dialog ref={ref} className={styles.dlg} aria-labelledby="apply-title" onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
        <div className={styles.dlgHead}>
          <h2 id="apply-title">{f.title}</h2>
          <button type="button" className={styles.dlgX} aria-label={f.cancel} onClick={() => ref.current?.close()}><X size={20} aria-hidden="true" /></button>
        </div>
        <p className={styles.dlgJob}><strong>{f.vacancy}:</strong> {vacancy}</p>
        {done ? (
          <div><p role="status" className={styles.demoDone}>{f.done}</p><button type="button" className={styles.btnGold} onClick={() => ref.current?.close()}>{f.cancel}</button></div>
        ) : (
          <form onSubmit={submit} noValidate className={styles.dlgForm}>
            {(["name", "phone", "email"] as const).map((k) => (
              <label key={k}>{f[k]}
                <input name={k} type={k === "email" ? "email" : k === "phone" ? "tel" : "text"} autoComplete={k === "name" ? "name" : k} inputMode={k === "phone" ? "tel" : undefined} aria-invalid={errors[k] ? true : undefined} aria-describedby={errors[k] ? `ap-${k}` : undefined} />
                {errors[k] && <span id={`ap-${k}`} role="alert" className={styles.err}>{errors[k]}</span>}
              </label>
            ))}
            <label>{f.note}<textarea name="note" rows={3} /></label>
            <p className={styles.dlgNote}>{f.cv}</p>
            <div className={styles.dlgBtns}><button type="submit" className={styles.btnGold}>{f.submit}</button><button type="button" className={styles.btnSolid} onClick={() => ref.current?.close()}>{f.cancel}</button></div>
          </form>
        )}
      </dialog>
    </div>
  );
}
