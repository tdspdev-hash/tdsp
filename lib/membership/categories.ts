import type { Locale } from "@/lib/i18n/config";
import { PACKAGE_FEES_TZS, tsh } from "@/lib/membership/fees";

/** Requested SUBSCRIPTION category (paper form, page 2). Not a constitutional membership class. */
export const MEMBERSHIP_CATEGORY_KEYS = ["kawaida", "hai", "premium"] as const;
export type MembershipCategoryKey = (typeof MEMBERSHIP_CATEGORY_KEYS)[number];

type Localized = Record<Locale, string>;

export type CategoryTerms = {
  /** null = not set: the card shows "to be confirmed". Amounts come from PACKAGE_FEES_TZS (lib/membership/fees.ts). */
  fee: Localized | null;
  duration: Localized | null;
  renewal: Localized | null;
  /** Wording copied from the paper form (page 2). Public display still needs TDSP approval (D14). */
  benefits: readonly Localized[];
};

const b = (sw: string, en: string): Localized => ({ sw, en });

const feeText = (k: keyof typeof PACKAGE_FEES_TZS): Localized => ({
  sw: `${tsh(PACKAGE_FEES_TZS[k].yearly)} kwa mwaka, au ${tsh(PACKAGE_FEES_TZS[k].monthly)} kwa mwezi`,
  en: `${tsh(PACKAGE_FEES_TZS[k].yearly)} per year, or ${tsh(PACKAGE_FEES_TZS[k].monthly)} per month`,
});
const DURATION: Localized = b("Miezi 12 (kwa mwaka) au mwezi 1 (kila mwezi)", "12 months (yearly) or 1 month (monthly)");

export const CATEGORY_TERMS: Record<MembershipCategoryKey, CategoryTerms> = {
  kawaida: {
    fee: feeText("kawaida"),
    duration: DURATION,
    renewal: null,
    benefits: [
      b("Ushauri wa kawaida", "Regular advice"),
      b("Taarifa za fursa mbalimbali", "Information on various opportunities"),
      b("Ushiriki wa mafunzo ya jumla", "Participation in general training"),
    ],
  },
  hai: {
    fee: feeText("hai"),
    duration: DURATION,
    renewal: null,
    benefits: [
      b("Kipaumbele cha kupata fursa", "Priority access to opportunities"),
      b("Ushauri wa kitaalamu", "Professional advice"),
      b("Mialiko ya mafunzo maalumu", "Invitations to special training"),
      b("Uunganishaji wa masoko na wadau", "Linkage to markets and stakeholders"),
    ],
  },
  premium: {
    fee: feeText("premium"),
    duration: DURATION,
    renewal: null,
    benefits: [
      b("Uunganishaji wa moja kwa moja na wadau", "Direct linkage with stakeholders"),
      b("Ushauri wa karibu wa kitaalamu", "Close professional advice"),
      b("Kipaumbele cha kwanza katika fursa", "First priority in opportunities"),
      b("Utambulisho maalumu wa TDSP", "Special TDSP identification"),
    ],
  },
};
