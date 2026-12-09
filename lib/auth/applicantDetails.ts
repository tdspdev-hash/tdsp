"use client";

/**
 * Browser-side calls for the applicant's PRIVATE administrative details (date of birth, identification,
 * photograph). Prepared against migration 0003_applicant_private_details (NOT applied). Every call acts
 * on the signed-in user's own row through a database function; none returns the values. The photograph
 * goes to the PRIVATE bucket (no public URL is ever requested). Nothing here is logged.
 */
import { createClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { saveAvatar } from "@/lib/member/avatar";
import { ID_DOC_BUCKET, checkIdDocument, idDocExtension, sniffIdDocument } from "@/lib/membership/idDocument";
import { PHOTO_BUCKET, checkPhoto, photoExtension, sniffPhoto } from "@/lib/membership/photo";

export type DetailsResult = "ok" | "invalid" | "locked" | "error";
export type PrivateStatus = { hasDateOfBirth: boolean; hasIdentification: boolean; hasPhoto: boolean };

/** Uploads the chosen photograph to the caller's own folder of the private bucket and links it. */
export async function uploadApplicantPhoto(file: File): Promise<DetailsResult> {
  if (!getSupabaseEnv()) return "error";
  if (checkPhoto(file) !== "ok" || !(await sniffPhoto(file))) return "invalid";
  try {
    const supabase = createClient();
    const { data } = await supabase.auth.getUser();
    if (!data.user) return "error";
    const path = `${data.user.id}/${crypto.randomUUID()}.${photoExtension(file.type)}`;
    const up = await supabase.storage.from(PHOTO_BUCKET).upload(path, file, { contentType: file.type, upsert: false });
    if (up.error) return "error";
    const link = await supabase.rpc("register_my_photo", { p_path: path });
    if (link.error) return /details_locked/.test(link.error.message) ? "locked" : "error";
    // The member also sees this photo as their own profile picture, unless they already chose one.
    // The avatar bucket has a 2 MB limit; a larger photo simply stays staff-only.
    const profile = await supabase.from("profiles").select("avatar_path").eq("id", data.user.id).maybeSingle();
    if (!profile.error && profile.data && !profile.data.avatar_path) await saveAvatar(data.user.id, file, null);
    return "ok";
  } catch {
    return "error";
  }
}

export async function saveDateOfBirth(isoDate: string): Promise<DetailsResult> {
  if (!getSupabaseEnv()) return "error";
  try {
    const { error } = await createClient().rpc("set_my_date_of_birth", { p_dob: isoDate });
    return error ? (/details_locked/.test(error.message) ? "locked" : error.code === "22023" ? "invalid" : "error") : "ok";
  } catch {
    return "error";
  }
}

export async function saveIdentification(type: string, number: string): Promise<DetailsResult> {
  if (!getSupabaseEnv()) return "error";
  try {
    const { error } = await createClient().rpc("set_my_identification", { p_type: type, p_number: number });
    return error ? (/details_locked/.test(error.message) ? "locked" : error.code === "22023" ? "invalid" : "error") : "ok";
  } catch {
    return "error";
  }
}

/** Which details are on file (never their values). */
export async function getMyPrivateStatus(): Promise<PrivateStatus | null> {
  if (!getSupabaseEnv()) return null;
  try {
    const { data, error } = await createClient().rpc("get_my_private_status");
    const row = Array.isArray(data) ? data[0] : data;
    if (error || !row) return null;
    return { hasDateOfBirth: !!row.has_date_of_birth, hasIdentification: !!row.has_identification, hasPhoto: !!row.has_photo };
  } catch {
    return null;
  }
}

/** Uploads the identification document to the caller's own folder of the private bucket and links it. */
export async function uploadIdDocument(file: File): Promise<DetailsResult> {
  if (!getSupabaseEnv()) return "error";
  if (checkIdDocument(file) !== "ok" || !(await sniffIdDocument(file))) return "invalid";
  try {
    const supabase = createClient();
    const { data } = await supabase.auth.getUser();
    if (!data.user) return "error";
    const path = `${data.user.id}/${crypto.randomUUID()}.${idDocExtension(file.type)}`;
    const up = await supabase.storage.from(ID_DOC_BUCKET).upload(path, file, { contentType: file.type, upsert: false });
    if (up.error) return "error";
    const link = await supabase.rpc("register_my_id_document" as never, { p_path: path } as never);
    if (link.error) return /details_locked/.test(link.error.message) ? "locked" : "error";
    return "ok";
  } catch {
    return "error";
  }
}

/** Whether an identification document is on file (never its path). */
export async function getMyIdDocumentStatus(): Promise<boolean | null> {
  if (!getSupabaseEnv()) return null;
  try {
    const { data, error } = await createClient().rpc("get_my_id_document_status" as never);
    return error ? null : data === true;
  } catch {
    return null;
  }
}
