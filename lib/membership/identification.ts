/** Identification types: the paper form's "NIDA/Kura/Leseni", plus passport. The applicant chooses ONE and gives its number. */
export const NATIONAL_ID_KEYS = ["nida", "voter_id", "driving_licence"] as const;
export const ID_TYPE_KEYS = [...NATIONAL_ID_KEYS, "passport"] as const;
export const ID_SCOPES = ["national", "international"] as const;
export type IdScope = (typeof ID_SCOPES)[number];
export type IdTypeKey = (typeof ID_TYPE_KEYS)[number];

/**
 * 5 to 30 letters, digits, spaces, slashes or hyphens. Per-type formats (for example the NIDA length) are NOT
 * enforced because TDSP has not supplied them (D23); keep in step with private.clean_id_number in migration 0003.
 */
export const ID_NUMBER_PATTERN = /^[A-Za-z0-9/ -]{5,30}$/;

export const isValidIdNumber = (v: string) => ID_NUMBER_PATTERN.test(v.trim());

/** Shows only the last four characters, for the review screen. */
export const maskIdNumber = (v: string) => {
  const t = v.trim();
  return t.length <= 4 ? t : `${"•".repeat(Math.min(t.length - 4, 12))}${t.slice(-4)}`;
};
