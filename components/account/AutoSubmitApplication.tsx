"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { submitApplication } from "@/lib/auth/client";

/**
 * The person already completed the Join form and everything the application needs is on file (photograph, ID document,
 * date of birth, identification number) with a verified email, but no application exists yet (for example they entered the
 * email code from the account page). Send it for them, once. The server refuses a second application, so a reload is safe.
 */
export function AutoSubmitApplication() {
  const router = useRouter();
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    submitApplication().then((r) => { if (r.status === "submitted" || r.status === "application_exists") router.refresh(); });
  }, [router]);
  return null;
}
