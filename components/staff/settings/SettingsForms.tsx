"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import styles from "@/components/staff/Staff.module.css";
import px from "./Settings.module.css";

export type OrgValues = { nameEn: string; nameSw: string; short: string; phone1: string; phone2: string; email: string; address: string; website: string };
type Edit = { edit: string; cancel: string; save: string; saving: string; saved: string; failed: string; forbidden: string; nameEn: string; nameSw: string; short: string; orgNoteSaved: string; prefsTitle: string; prefsText: string; on: string; off: string; events: Record<string, string>; prefsFailed: string };
type Labels = { phonePrimary: string; phoneSecondary: string; officialEmail: string; website: string; address: string };

/** Organisation details. The database function allows only a super administrator or someone holding settings.manage; this form only shows the result. */
export function OrgForm({ initial, e, l }: { initial: OrgValues; e: Edit; l: Labels }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState(initial);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "failed" | "forbidden">("idle");
  const set = (k: keyof OrgValues) => (ev: React.ChangeEvent<HTMLInputElement>) => setV((o) => ({ ...o, [k]: ev.target.value }));
  async function save(ev: React.FormEvent) {
    ev.preventDefault();
    setState("saving");
    const { error } = await createClient().rpc("staff_save_organisation_settings" as never, { p_name_en: v.nameEn, p_name_sw: v.nameSw, p_short_name: v.short, p_phone_primary: v.phone1, p_phone_second: v.phone2, p_email: v.email, p_address: v.address, p_website: v.website } as never);
    if (error) { setState(error.code === "42501" ? "forbidden" : "failed"); return; }
    setState("saved"); setOpen(false); router.refresh();
  }
  const field = (k: keyof OrgValues, label: string, type = "text") => <label key={k}>{label}<input type={type} value={v[k]} onChange={set(k)} maxLength={200} required={k === "nameEn" || k === "nameSw" || k === "short"} /></label>;
  return (
    <div>
      {!open && <button type="button" className={px.btnLink} onClick={() => { setOpen(true); setState("idle"); }}>{e.edit}</button>}
      {open && (
        <form className={styles.form} onSubmit={save} aria-label={e.edit}>
          {field("nameEn", e.nameEn)}{field("nameSw", e.nameSw)}{field("short", e.short)}
          {field("phone1", l.phonePrimary, "tel")}{field("phone2", l.phoneSecondary, "tel")}{field("email", l.officialEmail, "email")}{field("address", l.address)}{field("website", l.website, "url")}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="submit" className={px.btnLink} disabled={state === "saving"}>{state === "saving" ? e.saving : e.save}</button>
            <button type="button" className={px.btnLink} onClick={() => { setOpen(false); setV(initial); }}>{e.cancel}</button>
          </div>
        </form>
      )}
      <p role="status" aria-live="polite" className={px.note} hidden={state === "idle" || state === "saving"}>
        {state === "saved" ? `${e.saved} ${e.orgNoteSaved}` : state === "forbidden" ? e.forbidden : e.failed}
      </p>
    </div>
  );
}

/** Each person's own notification choices. Stored per person by the database; delivery by email is not connected. */
export function NotifyPrefs({ initial, e }: { initial: Record<string, boolean>; e: Edit }) {
  const [prefs, setPrefs] = useState(initial);
  const [error, setError] = useState(false);
  async function toggle(key: string) {
    const next = !(prefs[key] ?? true);
    setPrefs((p) => ({ ...p, [key]: next })); setError(false);
    const { error: err } = await createClient().rpc("staff_set_my_notification_preference" as never, { p_event: key, p_enabled: next } as never);
    if (err) { setPrefs((p) => ({ ...p, [key]: !next })); setError(true); }
  }
  return (
    <div>
      <h3 style={{ margin: "16px 0 4px", fontSize: "1rem" }}>{e.prefsTitle}</h3>
      <p className={px.note}>{e.prefsText}</p>
      <ul className={px.statusList}>
        {Object.entries(e.events).map(([k, label]) => {
          const on = prefs[k] ?? true;
          return <li key={k}><span>{label}</span><button type="button" className={px.btnLink} role="switch" aria-checked={on} onClick={() => toggle(k)} style={{ marginTop: 0, minWidth: 96 }}>{on ? e.on : e.off}</button></li>;
        })}
      </ul>
      {error && <p role="alert" className={px.note}>{e.prefsFailed}</p>}
    </div>
  );
}
