import { expect, test } from "@playwright/test";
import { checkServiceKeyProject } from "../lib/supabase/environment-guard";

// Synthetic tokens only: a JWT-shaped string whose payload carries a made-up project reference. No real key is used.
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = (claims: object) => `${b64({ alg: "HS256", typ: "JWT" })}.${b64(claims)}.c2lnbmF0dXJl`;
const URL_A = "https://aaaaaaaaaaaaaaaaaaaa.supabase.co";

test.describe("service-role key belongs to the configured project", () => {
  test("same project: ok", () => {
    expect(checkServiceKeyProject({ NEXT_PUBLIC_SUPABASE_URL: URL_A, SUPABASE_SERVICE_ROLE_KEY: jwt({ role: "service_role", ref: "aaaaaaaaaaaaaaaaaaaa" }) }).status).toBe("ok");
  });
  test("a key from another project is a mismatch, and the reason never echoes the key or a reference", () => {
    const key = jwt({ role: "service_role", ref: "bbbbbbbbbbbbbbbbbbbb" });
    const r = checkServiceKeyProject({ NEXT_PUBLIC_SUPABASE_URL: URL_A, SUPABASE_SERVICE_ROLE_KEY: key });
    expect(r.status).toBe("mismatch");
    expect(r.reason).not.toContain(key);
    expect(r.reason).not.toContain("bbbbbbbbbbbbbbbbbbbb");
    expect(r.reason).not.toContain("aaaaaaaaaaaaaaaaaaaa");
  });
  test("cases that cannot be compared are unknown, never blocked", () => {
    for (const env of [
      {},
      { NEXT_PUBLIC_SUPABASE_URL: URL_A },
      { NEXT_PUBLIC_SUPABASE_URL: URL_A, SUPABASE_SERVICE_ROLE_KEY: "sb_secret_notajwt" },
      { NEXT_PUBLIC_SUPABASE_URL: URL_A, SUPABASE_SERVICE_ROLE_KEY: "a.b.c" },
      { NEXT_PUBLIC_SUPABASE_URL: URL_A, SUPABASE_SERVICE_ROLE_KEY: jwt({ role: "service_role" }) },
      { NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54999", SUPABASE_SERVICE_ROLE_KEY: jwt({ ref: "bbbbbbbbbbbbbbbbbbbb" }) }, // local test stand-in: no project to compare
    ]) expect(checkServiceKeyProject(env).status).toBe("unknown");
  });
});
