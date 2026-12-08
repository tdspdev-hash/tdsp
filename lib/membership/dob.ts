/** Date of birth as typed in a date field (YYYY-MM-DD): a real calendar date between 1900-01-01 and today. */
export const DOB_MIN = "1900-01-01";

export const todayIso = (now = new Date()) => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

export function isValidDob(value: string, now = new Date()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return false; // e.g. 2026-02-30
  return value >= DOB_MIN && value <= todayIso(now);
}
