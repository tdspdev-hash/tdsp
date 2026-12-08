"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { submitApplication } from "@/lib/auth/client";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { Alert } from "../forms/Alert";
import lg from "./LoginContent.module.css";

type Dict = Dictionary["accountPage"]["member"]["application"];

/**
 * Submits the signed-in user's membership application. One click sends one request (the button is
 * disabled while it runs, and the server allows only one open application per user).
 */
export function SubmitApplication({ dict }: { dict: Pick<Dict, "send" | "sending" | "errors"> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<keyof Dict["errors"] | null>(null);
  const router = useRouter();

  const onClick = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await submitApplication();
    if (result.status === "submitted") {
      router.refresh();
      return;
    }
    // An existing application: reload to show its status.
    if (result.status === "application_exists") router.refresh();
    setError(result.status);
    setBusy(false);
  };

  return (
    <div>
      <button type="button" className={lg.submit} disabled={busy} onClick={onClick}>
        {busy ? dict.sending : dict.send}
      </button>
      {error && <Alert kind="error">{dict.errors[error]}</Alert>}
    </div>
  );
}
