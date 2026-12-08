import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type OwnAvatar = { path: string; url: string } | null;

/**
 * The signed-in member's own profile photo as a short-lived signed URL, or null (no photo, column or bucket missing,
 * or any error: the UI then shows initials). Cached per request so the layout and the page share one lookup.
 * Reads only the member's own folder in the private member-avatars bucket (storage policy: own folder only).
 */
export const getOwnAvatar = cache(async (userId: string): Promise<OwnAvatar> => {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.from("profiles").select("avatar_path").eq("id", userId).maybeSingle();
    const path = error ? null : data?.avatar_path;
    if (!path || !path.startsWith(`${userId}/`)) return null;
    const signed = await supabase.storage.from("member-avatars").createSignedUrl(path, 3600);
    return signed.error || !signed.data?.signedUrl ? null : { path, url: signed.data.signedUrl };
  } catch {
    return null;
  }
});
