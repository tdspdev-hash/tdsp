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

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The signed-in user, waiting a moment for a session that was only just set (sign-up code accepted). */
async function waitForUser(supabase: ReturnType<typeof createClient>) {
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt > 0) await sleep(500 * attempt);
    try {
      const { data } = await supabase.auth.getUser();
      if (data.user) return data.user;
      await supabase.auth.refreshSession();
    } catch {
      // try again
    }
  }
  return null;
}

/**
 * Uploads a file and links it, retrying a transient failure. Right after the sign-up code is accepted the browser may not
 * hold the new session yet (the first request then goes out unauthenticated and is refused), so each attempt first waits for
 * the session. The path is fixed for all attempts: a retry after the file landed but linking failed does not leave a stray file.
 * "locked" is final and never retried.
 */
async function uploadAndLink(bucket: string, path: string, file: File, link: (supabase: ReturnType<typeof createClient>) => Promise<{ error: { message: string } | null }>): Promise<DetailsResult> {
  const supabase = createClient();
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) await sleep(600 * attempt);
    try {
      const { data: s } = await supabase.auth.getSession();
      if (!s.session) { await supabase.auth.refreshSession(); continue; }
      const up = await supabase.storage.from(bucket).upload(path, file, { contentType: file.type, upsert: false });
      // "Already exists" means an earlier attempt stored it: go on to link it.
      if (up.error && !/already exists|duplicate/i.test(up.error.message)) continue;
      const res = await link(supabase);
      if (!res.error) return "ok";
      if (/details_locked/.test(res.error.message)) return "locked";
    } catch {
      // try again
    }
  }
  return "error";
}
export type PrivateStatus = { hasDateOfBirth: boolean; hasIdentification: boolean; hasPhoto: boolean };

/** Uploads the chosen photograph to the caller's own folder of the private bucket and links it. */
export async function uploadApplicantPhoto(file: File): Promise<DetailsResult> {
  if (!getSupabaseEnv()) return "error";
  if (checkPhoto(file) !== "ok" || !(await sniffPhoto(file))) return "invalid";
  try {
    const supabase = createClient();
    const user = await waitForUser(supabase);
    if (!user) return "error";
    const path = `${user.id}/${crypto.randomUUID()}.${photoExtension(file.type)}`;
    const stored = await uploadAndLink(PHOTO_BUCKET, path, file, async (c) => c.rpc("register_my_photo", { p_path: path }));
    if (stored !== "ok") return stored;
    // The member also sees this photo as their own profile picture, unless they already chose one.
    // The avatar bucket has a 2 MB limit; a larger photo simply stays staff-only.
    const profile = await supabase.from("profiles").select("avatar_path").eq("id", user.id).maybeSingle();
    if (!profile.error && profile.data && !profile.data.avatar_path) await saveAvatar(user.id, file, null);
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
    const user = await waitForUser(supabase);
    if (!user) return "error";
    const path = `${user.id}/${crypto.randomUUID()}.${idDocExtension(file.type)}`;
    return await uploadAndLink(ID_DOC_BUCKET, path, file, async (c) => c.rpc("register_my_id_document" as never, { p_path: path } as never));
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
