import "server-only";
import { createClient } from "@supabase/supabase-js";
import { checkServiceKeyProject } from "./environment-guard";

/**
 * Service-role client for the few server-only jobs that no signed-in person may do for themselves:
 * issuing and checking email codes, and setting a new password after a recovery code.
 * It reads SUPABASE_SERVICE_ROLE_KEY (never NEXT_PUBLIC_, never sent to the browser, never logged).
 * Returns null when it is not configured, or when the key was issued for a different project than the URL
 * (see checkServiceKeyProject): callers must report "not configured", never pretend success.
 */
export function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  if (checkServiceKeyProject(process.env).status === "mismatch") return null; // never send a key to a project it was not issued for
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
