/**
 * Passport-photo file rules. PROPOSED defaults (JPEG or PNG, up to 5 MB) awaiting TDSP/Ecky confirmation:
 * keep in step with the bucket limits in migration 0003_applicant_private_details.
 */
export const PHOTO_TYPES = ["image/jpeg", "image/png"] as const;
export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const PHOTO_BUCKET = "applicant-photos";

export type PhotoCheck = "ok" | "type" | "size" | "empty";

export function checkPhoto(file: Pick<File, "type" | "size">): PhotoCheck {
  if (!(PHOTO_TYPES as readonly string[]).includes(file.type)) return "type";
  if (file.size <= 0) return "empty";
  if (file.size > PHOTO_MAX_BYTES) return "size";
  return "ok";
}

export const photoExtension = (type: string) => (type === "image/png" ? "png" : "jpg");

/**
 * Checks the file's first bytes (its signature), not just the type the browser declared: JPEG starts FF D8 FF, PNG
 * starts 89 50 4E 47 0D 0A 1A 0A. This is a CLIENT-SIDE check only and can be bypassed by calling the Storage API
 * directly; the bucket enforces the declared type and size but does not inspect contents (see doc 26/27).
 */
export async function sniffPhoto(file: Blob): Promise<boolean> {
  try {
    const b = new Uint8Array(await file.slice(0, 8).arrayBuffer());
    const jpeg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
    const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => b[i] === v);
    return jpeg || png;
  } catch {
    return false;
  }
}
