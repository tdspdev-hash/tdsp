"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import styles from "./Member.module.css";

type MarkProps = { id?: string; label: string; error: string };

/**
 * Marks one notification (id) or all of the member's own as read. The database function only ever changes the
 * caller's rows. On success the page is re-rendered with ?done=one|all so a status message is shown from the server.
 */
export function MarkReadButton({ id, label, error }: MarkProps) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <>
      <button
        type="button"
        className={styles.linkButton}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setFailed(false);
          const supabase = createClient();
          const { error: e } = id ? await supabase.rpc("mark_my_notification_read", { p_id: id }) : await supabase.rpc("mark_all_my_notifications_read");
          if (e) {
            setFailed(true);
            setBusy(false);
            return;
          }
          const next = new URLSearchParams(params.toString());
          next.set("done", id ? "one" : "all");
          router.replace(`${pathname}?${next.toString()}`);
          router.refresh();
          setBusy(false);
        }}
      >
        {label}
      </button>
      {failed && <span role="alert" className={styles.inlineError}>{error}</span>}
    </>
  );
}

/** Retry after a load error: asks the server to render the page again. */
export function RetryButton({ label }: { label: string }) {
  const router = useRouter();
  return (
    <button type="button" className={styles.button} onClick={() => router.refresh()}>
      {label}
    </button>
  );
}
