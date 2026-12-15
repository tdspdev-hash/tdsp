import { z } from "zod";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";

export const NOTE_MAX = 300;
/** Tanzanian number typed after the fixed +255 prefix: nine digits, with or without a leading 0 (same rule as Join). */
const PHONE_PATTERN = /^0?[0-9]{9}$/;

/** Details a supporter leaves in the Give Us Funds window. Nothing is stored; TDSP is emailed (app/actions/contact.ts). */
export function createFundingInterestSchema(e: Dictionary["projectsPage"]["funding"]["modal"]["errors"]) {
  return z.object({
    name: z.string().trim().min(1, e.nameRequired).max(100, e.nameLong),
    email: z.string().trim().min(1, e.emailRequired).pipe(z.email(e.emailInvalid)),
    phone: z.string().trim().min(1, e.phoneRequired).regex(PHONE_PATTERN, e.phoneInvalid),
    note: z.string().trim().max(NOTE_MAX, e.noteLong).optional(),
    website: z.string().optional(), // hidden trap field
  });
}
export type FundingInterestValues = z.infer<ReturnType<typeof createFundingInterestSchema>>;
