import { defineConfig } from "@playwright/test";

/**
 * Signed-in member portal tests against a LOCAL stand-in (tests-member/fake-supabase.mjs),
 * never the live project. It checks the app's behaviour, not Row Level Security.
 * Run with:  npx playwright test -c playwright.member.config.ts
 * The build writes to .next-member; tsconfig.json is restored because Next edits it.
 */
export default defineConfig({
  testDir: "./tests-member",
  reporter: [["list"]],
  use: { baseURL: "http://localhost:3403" },
  projects: [
    { name: "phone", use: { browserName: "chromium", viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true } },
    { name: "tablet", use: { browserName: "chromium", viewport: { width: 768, height: 1024 } } },
    { name: "desktop", use: { browserName: "chromium", viewport: { width: 1440, height: 900 } } },
  ],
  webServer: [
    { command: "node tests-member/fake-supabase.mjs", port: 54999, reuseExistingServer: false },
    {
      command:
        "cp tsconfig.json .tsconfig.keep && npx next build; code=$?; mv .tsconfig.keep tsconfig.json; test $code -eq 0 && npx next start -p 3403",
      url: "http://localhost:3403/sw",
      timeout: 300_000,
      reuseExistingServer: false,
      env: {
        // Tests must not depend on the real payment details in .env.local: start with none set (empty values win over .env.local).
        NEXT_PUBLIC_PAY_BANK_NAME: "",
        NEXT_PUBLIC_PAY_ACCOUNT_NAME: "",
        NEXT_PUBLIC_PAY_ACCOUNT_NUMBER: "",
        NEXT_PUBLIC_PAY_MOBILE_NETWORK: "",
        NEXT_PUBLIC_PAY_MOBILE_NUMBER: "",
        NEXT_PUBLIC_PAY_MOBILE_NAME: "",
        TDSP_DEMO_DATA: "0", // .env.local turns the master demo switch on for the dev server; tests choose features explicitly
        NEXT_DIST_DIR: ".next-member",
        NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54999",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fake_for_local_tests",
        SUPABASE_SERVICE_ROLE_KEY: "fake-service-role-key-for-local-tests", // server-only; the fake accepts it for the email-code functions
        TDSP_MAIL_SINK_URL: "http://127.0.0.1:54999/__mail", // tests read the emailed code here instead of using SMTP
        MAIL_HOST: "", // never a real SMTP server from a test, even if the sink were missing
        MAIL_USERNAME: "",
        MAIL_PASSWORD: "",
        MAIL_FROM_ADDRESS: "",
      CONTACT_EMAIL_TO: "", // tests use the official address, never a developer inbox from .env.local
      EMAIL_IMAGE_BASE_URL: "",
        TDSP_CONTACT_IP_LIMIT: "1000", // all test traffic shares one local address
        // Collect DOB, identification and photograph in this build (the public build leaves them off).
        NEXT_PUBLIC_COLLECT_APPLICANT_PRIVATE: "true",
      },
    },
    {
      // Same build, demo fixtures switched on (explicit opt-in, never on a production deployment).
      command: "npx next start -p 3404",
      url: "http://localhost:3404/sw",
      timeout: 120_000,
      reuseExistingServer: false,
      env: {
        // Tests must not depend on the real payment details in .env.local: start with none set (empty values win over .env.local).
        NEXT_PUBLIC_PAY_BANK_NAME: "",
        NEXT_PUBLIC_PAY_ACCOUNT_NAME: "",
        NEXT_PUBLIC_PAY_ACCOUNT_NUMBER: "",
        NEXT_PUBLIC_PAY_MOBILE_NETWORK: "",
        NEXT_PUBLIC_PAY_MOBILE_NUMBER: "",
        NEXT_PUBLIC_PAY_MOBILE_NAME: "",
        TDSP_DEMO_DATA: "0", // .env.local turns the master demo switch on for the dev server; tests choose features explicitly
        NEXT_DIST_DIR: ".next-member",
        NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54999",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fake_for_local_tests",
        SUPABASE_SERVICE_ROLE_KEY: "fake-service-role-key-for-local-tests", // server-only; the fake accepts it for the email-code functions
        TDSP_MAIL_SINK_URL: "http://127.0.0.1:54999/__mail", // tests read the emailed code here instead of using SMTP
        MAIL_HOST: "", // never a real SMTP server from a test, even if the sink were missing
        MAIL_USERNAME: "",
        MAIL_PASSWORD: "",
        MAIL_FROM_ADDRESS: "",
      CONTACT_EMAIL_TO: "", // tests use the official address, never a developer inbox from .env.local
      EMAIL_IMAGE_BASE_URL: "",
        TDSP_CONTACT_IP_LIMIT: "1000", // all test traffic shares one local address
        TDSP_DEMO_SERVICE_REQUESTS: "1",
        TDSP_DEMO_MARKETS: "1",
        TDSP_DEMO_TRAINING: "1",
        TDSP_DEMO_DOCUMENTS: "1",
        TDSP_DEMO_NOTIFICATIONS: "1",
        TDSP_DEMO_PORTAL: "1",
        TDSP_DEMO_JOBS: "1",
        TDSP_DEMO_REAL_FILES: "0", // real client files are for the local dev server only; tests use the fixtures
      },
    },
  ],
});
