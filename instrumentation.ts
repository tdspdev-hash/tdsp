import { checkServiceKeyProject } from "@/lib/supabase/environment-guard";

/**
 * Runs once when the server starts. It only reports a configuration mistake in plain words (no key, no URL, no
 * project reference is printed), so a wrong service-role key shows up at start-up instead of as silent 401s.
 */
export function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const key = checkServiceKeyProject(process.env);
  if (key.status === "mismatch") {
    console.error(`[TDSP config] ${key.reason} The email-code and admin functions are switched off until it is fixed.`);
  }
}
