/**
 * DEV / PROD environment guard. PREPARED, NOT WIRED INTO THE APP YET (awaiting Ecky's review).
 *
 * Problem it prevents: a production deployment talking to the DEV database (or the reverse: a laptop or preview
 * deployment writing to the PROD database). The two Supabase projects are separate, so the only way they get mixed
 * is a wrong environment variable. This module turns that mistake into a loud, early failure.
 *
 * How it decides (pure function, no network, no secrets):
 *   - Which project the app is pointed at: the project reference taken from NEXT_PUBLIC_SUPABASE_URL
 *     (https://<ref>.supabase.co). Only the reference is compared; the URL itself is never returned or logged.
 *   - Which project it SHOULD be pointed at: VERCEL_ENV === "production" means PROD; anything else (local, preview,
 *     development, CI) means DEV.
 *   - The two expected references come from TDSP_SUPABASE_DEV_REF and TDSP_SUPABASE_PROD_REF (project references are
 *     identifiers, not secrets, but they are kept in environment variables so the repo stays free of them).
 *
 * Result statuses:
 *   ok            - the configured project is the one this environment should use.
 *   mismatch      - the configured project is the OTHER environment's project, or neither known project.
 *   unconfigured  - a reference needed for the check is missing, or the URL is not a recognised Supabase URL.
 * Fail-closed rule for callers (see wiring proposal in docs/markdown-files/33): in production, anything other than
 * "ok" must stop Supabase use; outside production, "mismatch" must stop it and "unconfigured" only warns, so a fresh
 * local checkout still starts.
 */
export type EnvironmentName = "dev" | "prod";
export type GuardStatus = "ok" | "mismatch" | "unconfigured";

export type GuardResult = {
  status: GuardStatus;
  /** What this runtime should be using. */
  expected: EnvironmentName;
  /** Which known project the URL points at, or null when it is neither or cannot be read. */
  actual: EnvironmentName | null;
  /** Short, secret-free explanation, safe to log. */
  reason: string;
};

type Env = Record<string, string | undefined>;

/** "https://abcdefgh.supabase.co" -> "abcdefgh". Anything else -> null. Never throws. */
export function projectRefFromUrl(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return null;
    const m = /^([a-z0-9]{10,40})\.supabase\.co$/i.exec(u.hostname);
    return m ? m[1].toLowerCase() : null;
  } catch {
    return null;
  }
}

export function expectedEnvironment(env: Env): EnvironmentName {
  return env.VERCEL_ENV === "production" ? "prod" : "dev";
}

export function checkSupabaseEnvironment(env: Env): GuardResult {
  const expected = expectedEnvironment(env);
  const devRef = env.TDSP_SUPABASE_DEV_REF?.trim().toLowerCase() || null;
  const prodRef = env.TDSP_SUPABASE_PROD_REF?.trim().toLowerCase() || null;
  const urlRef = projectRefFromUrl(env.NEXT_PUBLIC_SUPABASE_URL);

  if (!urlRef) {
    return { status: "unconfigured", expected, actual: null, reason: "The Supabase URL is missing or not a recognised project URL." };
  }
  if (!devRef || !prodRef) {
    return { status: "unconfigured", expected, actual: null, reason: "TDSP_SUPABASE_DEV_REF and TDSP_SUPABASE_PROD_REF must both be set to run the check." };
  }
  if (devRef === prodRef) {
    return { status: "unconfigured", expected, actual: null, reason: "The dev and prod references are identical, which is a configuration error." };
  }

  const actual: EnvironmentName | null = urlRef === prodRef ? "prod" : urlRef === devRef ? "dev" : null;
  if (actual === null) {
    return { status: "mismatch", expected, actual, reason: "The configured project is neither the known dev nor the known prod project." };
  }
  if (actual !== expected) {
    return {
      status: "mismatch",
      expected,
      actual,
      reason:
        expected === "prod"
          ? "A production deployment is pointed at the DEV project."
          : "A non-production environment is pointed at the PROD project.",
    };
  }
  return { status: "ok", expected, actual, reason: "The configured project matches this environment." };
}

/** True when the caller must refuse to use Supabase (fail-closed rule above). */
export function mustBlock(result: GuardResult, env: Env): boolean {
  if (result.status === "ok") return false;
  if (expectedEnvironment(env) === "prod") return true;
  return result.status === "mismatch";
}

/**
 * KEY CHECK (separate from the DEV/PROD check above): does the service-role key belong to the project the URL points at?
 * A legacy service-role key is a JWT whose public claims carry the project reference ("ref"). Comparing that reference
 * with the URL's reference catches a key pasted from the wrong project, which otherwise shows up only as silent 401s.
 * Only the claim is read; the key is never returned, logged or sent anywhere. New-style "sb_secret_" keys carry no
 * reference, so they cannot be checked here and are reported as "unknown" (not blocked).
 *   ok       - the key's project matches the URL's project.
 *   mismatch - the key was issued for a different project: refuse to use it.
 *   unknown  - no key, not a legacy JWT, or no readable claim: nothing to compare.
 */
export type KeyCheck = { status: "ok" | "mismatch" | "unknown"; reason: string };

export function checkServiceKeyProject(env: Env): KeyCheck {
  const key = env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const urlRef = projectRefFromUrl(env.NEXT_PUBLIC_SUPABASE_URL);
  if (!key || !urlRef) return { status: "unknown", reason: "No service-role key or no recognised Supabase URL to compare." };
  const parts = key.split(".");
  if (parts.length !== 3) return { status: "unknown", reason: "The key is not a legacy JWT key, so its project cannot be read." };
  try {
    const claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as { ref?: unknown };
    if (typeof claims.ref !== "string") return { status: "unknown", reason: "The key carries no project reference." };
    return claims.ref.toLowerCase() === urlRef
      ? { status: "ok", reason: "The service-role key belongs to the configured project." }
      : { status: "mismatch", reason: "SUPABASE_SERVICE_ROLE_KEY was issued for a different Supabase project than NEXT_PUBLIC_SUPABASE_URL points at." };
  } catch {
    return { status: "unknown", reason: "The key's claims could not be read." };
  }
}
