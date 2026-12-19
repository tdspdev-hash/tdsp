/** Two capital letters: first and last word of the name (ZZ Wakala Majaribio gives ZM). */
export function initials(name: string): string {
  const w = name.trim().split(/\s+/).filter(Boolean);
  if (w.length === 0) return "?";
  return ((w[0][0] ?? "") + (w.length > 1 ? w[w.length - 1][0] ?? "" : "")).toUpperCase();
}
export const pctOf = (n: number, of: number) => Math.min(100, Math.round((n / Math.max(1, of)) * 100));
