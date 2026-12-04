import type { Locale } from "@/lib/i18n/config";

/** Requested SUBSCRIPTION category (paper form, page 2). Not a constitutional membership class. */
export const MEMBERSHIP_CATEGORY_KEYS = ["kawaida", "hai", "premium"] as const;
export type MembershipCategoryKey = (typeof MEMBERSHIP_CATEGORY_KEYS)[number];

type Localized = Record<Locale, string>;

export type CategoryTerms = {
  /** null = not confirmed by TDSP: the card shows "to be confirmed". Never put an unapproved amount here (D2, D3). */
  fee: Localized | null;
  duration: Localized | null;
  renewal: Localized | null;
  /** Wording copied from the paper form (page 2). Public display still needs TDSP approval (D14). */
  benefits: readonly Localized[];
};

const b = (sw: string, en: string): Localized => ({ sw, en });

export const CATEGORY_TERMS: Record<MembershipCategoryKey, CategoryTerms> = {
  kawaida: {
    fee: null,
    duration: null,
    renewal: null,
    benefits: [
      b("Ushauri wa kawaida", "Regular advice"),
      b("Taarifa za fursa mbalimbali", "Information on various opportunities"),
      b("Ushiriki wa mafunzo ya jumla", "Participation in general training"),
    ],
  },
  hai: {
    fee: null,
    duration: null,
    renewal: null,
    benefits: [
      b("Kipaumbele cha kupata fursa", "Priority access to opportunities"),
      b("Ushauri wa kitaalamu", "Professional advice"),
      b("Mialiko ya mafunzo maalumu", "Invitations to special training"),
      b("Uunganishaji wa masoko na wadau", "Linkage to markets and stakeholders"),
    ],
  },
  premium: {
    fee: null,
    duration: null,
    renewal: null,
    benefits: [
      b("Uunganishaji wa moja kwa moja na wadau", "Direct linkage with stakeholders"),
      b("Ushauri wa karibu wa kitaalamu", "Close professional advice"),
      b("Kipaumbele cha kwanza katika fursa", "First priority in opportunities"),
      b("Utambulisho maalumu wa TDSP", "Special TDSP identification"),
    ],
  },
};
