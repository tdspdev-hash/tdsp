"use client";

import { useRouter } from "next/navigation";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { resendSignupCode, verifySignupCode } from "@/lib/auth/client";
import { OtpForm } from "./OtpForm";
import styles from "./MemberArea.module.css";

/** Shown to a signed-in person whose email is not verified yet. Verifying only proves the email; it does not submit an application. */
export function VerifyEmailCard({ lang, email, dict }: { lang: Locale; email: string; dict: Pick<Dictionary, "otp" | "form"> }) {
  const router = useRouter();
  return (
    <section className={styles.card} aria-label={dict.otp.title}>
      <OtpForm
        dict={dict}
        email={email}
        purpose="signup"
        codeJustSent={false}
        onVerify={(code) => verifySignupCode(code, null, false)}
        onResend={() => resendSignupCode(lang)}
        onVerified={() => router.refresh()}
      />
    </section>
  );
}
