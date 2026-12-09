/**
 * Identification-document file rules (a scan or photograph of the NIDA, Voter ID or Driving Licence). PROPOSED defaults
 * awaiting TDSP confirmation: JPEG, PNG or PDF, up to 5 MB. Keep in step with migration 0026_applicant_id_document.
 */
export const ID_DOC_TYPES = ["image/jpeg", "image/png", "application/pdf"] as const;
export const ID_DOC_MAX_BYTES = 5 * 1024 * 1024;
export const ID_DOC_BUCKET = "applicant-id-documents";

export type IdDocCheck = "ok" | "type" | "size" | "empty";

export function checkIdDocument(file: Pick<File, "type" | "size">): IdDocCheck {
  if (!(ID_DOC_TYPES as readonly string[]).includes(file.type)) return "type";
  if (file.size <= 0) return "empty";
  if (file.size > ID_DOC_MAX_BYTES) return "size";
  return "ok";
}

export const idDocExtension = (type: string) => (type === "image/png" ? "png" : type === "application/pdf" ? "pdf" : "jpg");

/** Checks the file's first bytes (JPEG FF D8 FF, PNG 89 50 4E 47 0D 0A 1A 0A, PDF "%PDF"). Client-side only; the bucket does not inspect contents. */
export async function sniffIdDocument(file: Blob): Promise<boolean> {
  try {
    const b = new Uint8Array(await file.slice(0, 8).arrayBuffer());
    const jpeg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
    const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => b[i] === v);
    const pdf = b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46;
    return jpeg || png || pdf;
  } catch {
    return false;
  }
}
