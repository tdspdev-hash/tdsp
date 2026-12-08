import type { Dictionary } from "./sw";

/** English text of the email verification code (OTP): sign-up, sign-in before verification, and password recovery. */
export const otpEn: Dictionary["otp"] = {
  title: "Verify your email",
  titleRecovery: "Enter your recovery code",
  text: "We sent a 6-digit code to {email}. Enter it below to continue. The code expires after a short time.",
  textRecovery: "If {email} is registered, we sent a 6-digit code. Enter it below to set a new password.",
  label: "6-digit code",
  placeholder: "______",
  verify: "Verify",
  verifying: "Verifying...",
  resend: "Send code again",
  resending: "Sending...",
  resendWait: "You can resend in {s} seconds",
  resent: "A new code was sent. Check your spam folder too.",
  notSent: "Your email {email} is not verified yet. Tap the button below to receive a 6-digit code.",
  sendCode: "Send me a code",
  changeEmail: "Use a different email",
  errors: {
    required: "Enter the 6-digit code.",
    format: "The code has 6 digits only.",
    invalid: "The code is wrong or has expired. Request a new code and try again.",
    rateLimited: "Too many requests. Wait a moment and try again.",
    generic: "We could not verify. Try again.",
    resendFailed: "We could not send a code. Try again later.",
  },
};
