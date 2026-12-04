/** Identification types from the paper form ("NIDA/Kura/Leseni"). The applicant chooses ONE and gives its number. */
export const ID_TYPE_KEYS = ["nida", "voter_id", "driving_licence"] as const;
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
