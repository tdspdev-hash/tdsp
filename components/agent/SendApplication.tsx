"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert } from "@/components/forms/Alert";
import styles from "@/components/staff/Staff.module.css";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { MEMBERSHIP_FEATURES } from "@/lib/membership/features";
import { createClient } from "@/lib/supabase/client";
import { APPLICANT_TYPE_KEYS } from "@/lib/validation/auth";
import { uploadPersonPhoto } from "./upload";

/** Finishes an application that was not sent, or sends it again after TDSP asked for a correction. */
export function SendApplication({ personId, needsPhoto, dict }: { personId: string; needsPhoto: boolean; dict: Pick<Dictionary, "join" | "agent"> }) {
  const d = dict.agent.send;
  const router = useRouter();
  const [type, setType] = useState("");
  const [other, setOther] = useState("");
  const [adult, setAdult] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const askPhoto = needsPhoto && MEMBERSHIP_FEATURES.photograph;
  const fail = (text: string) => { setBusy(false); setMessage({ kind: "error", text }); };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    if (!type || !adult || (type === "other" && !other.trim())) return setMessage({ kind: "error", text: d.errors.required });
    setBusy(true);
    if (askPhoto && !(photo && (await uploadPersonPhoto(personId, photo)))) return fail(d.errors.photo);
    const { data, error } = await createClient().rpc("agent_submit_application", { p_client: personId, p_applicant_type: type, p_applicant_type_other: other.trim() || null, p_occupation: null, p_is_adult: adult });
    if (error) return fail((d.errors as Record<string, string>)[error.message] ?? d.errors.error);
    setBusy(false);
    setMessage({ kind: "success", text: `${d.sent} ${data}` });
    router.refresh();
  };

  return (
    <form className={`${styles.form} ${styles.item}`} onSubmit={send} noValidate aria-label={d.title}>
      <h2>{d.title}</h2>
      <label>{d.type}<select value={type} onChange={(e) => setType(e.target.value)}><option value="" />{APPLICANT_TYPE_KEYS.map((k) => <option key={k} value={k}>{dict.join.applicantTypes[k]}</option>)}</select></label>
      {type === "other" && <label>{d.other}<input value={other} maxLength={100} onChange={(e) => setOther(e.target.value)} /></label>}
      {askPhoto && <label>{d.photo}<input type="file" accept="image/jpeg,image/png" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} /></label>}
      <label><span><input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} /> {d.adult}</span></label>
      <button type="submit" className={`${styles.btn} ${styles.btnPrimary}`} disabled={busy}>{d.button}</button>
      {message && <Alert kind={message.kind}>{message.text}</Alert>}
    </form>
  );
}
