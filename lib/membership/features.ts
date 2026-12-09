/**
 * Switches for registration details. Each is OFF until its backend exists and TDSP has decided.
 *
 * - dateOfBirth / identification / photograph: approved by Ecky for TDSP administrative use (1 Dec 2026). They are ON only
 *   when NEXT_PUBLIC_COLLECT_APPLICANT_PRIVATE=true, set at build time AFTER migration
 *   0003_applicant_private_details has been reviewed, applied and verified. Without that migration the
 *   data could not be stored, so the app must not ask for it. Retention and minimum age (D22, D24) are still open.
 * - identification: same switch as the other private details; no identification document photo or scan is collected.
 * - paymentProof (D30, fees) stays off: not approved.
 */
// ON unless switched off with NEXT_PUBLIC_COLLECT_APPLICANT_PRIVATE=false (Ecky, 9 Dec 2026: TDSP staff need these details for
// their work; migration 0003 is applied on DEV and PROD).
const COLLECT_PRIVATE = process.env.NEXT_PUBLIC_COLLECT_APPLICANT_PRIVATE !== "false";

export const MEMBERSHIP_FEATURES = {
  dateOfBirth: COLLECT_PRIVATE,
  photograph: COLLECT_PRIVATE,
  identification: COLLECT_PRIVATE, // approved for administrative use (1 Dec 2026); retention and accepted formats still open (D23)
  paymentProof: false, // D30 and fee approval (D2, D3, D4)
} as const;
