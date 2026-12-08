"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import styles from "./Entrepreneurship.module.css";

type Dict = Dictionary["portal"]["entrepreneurship"]["detail"];

/** Sends one own business for TDSP review (submit_my_business). The database checks ownership, completeness and the current status. */
export function SubmitBusiness({ id, dict }: { id: string; dict: Dict }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  async function submit() {
    setBusy(true);
    setMessage(null);
    const { error } = await createClient().rpc("submit_my_business", { p_id: id });
    setBusy(false);
    if (error) {
      const m = error.message ?? "";
      const text = ["PGRST202", "42883"].includes(error.code ?? "") ? dict.errors.notAvailable : m.includes("incomplete") ? dict.errors.incomplete : m.includes("not_submittable") ? dict.errors.locked : m.includes("not_a_member") ? dict.errors.notMember : dict.errors.generic;
      return setMessage({ kind: "error", text });
    }
    setMessage({ kind: "ok", text: dict.submitOk });
    router.refresh();
  }
  return (
    <div className={styles.submitBox}>
      <p className={styles.hint}>{dict.submitHelp}</p>
      <button type="button" className={styles.btnGold} disabled={busy} onClick={submit}>{busy ? dict.submitting : dict.submit}</button>
      <div aria-live="polite">{message && <p role={message.kind === "error" ? "alert" : "status"} className={message.kind === "ok" ? styles.msgOk : styles.msgError}>{message.text}</p>}</div>
    </div>
  );
}
