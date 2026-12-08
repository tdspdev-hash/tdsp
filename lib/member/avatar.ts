import { createClient } from "@/lib/supabase/client";

export const AVATAR_BUCKET = "member-avatars";
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export type AvatarResult = { status: "ok"; path: string | null } | { status: "bad_type" | "too_big" | "error" };

/** Checks the file before anything is sent. The bucket enforces the same limits again. */
export function checkAvatarFile(file: File): "ok" | "bad_type" | "too_big" {
  if (!EXT[file.type]) return "bad_type";
  return file.size > AVATAR_MAX_BYTES ? "too_big" : "ok";
}

/** Uploads to `<user id>/avatar.<ext>` (own folder only), points the profile at it, and removes an old file with another extension. */
export async function saveAvatar(userId: string, file: File, previousPath: string | null): Promise<AvatarResult> {
  const check = checkAvatarFile(file);
  if (check !== "ok") return { status: check };
  try {
    const supabase = createClient();
    const path = `${userId}/avatar.${EXT[file.type]}`;
    const up = await supabase.storage.from(AVATAR_BUCKET).upload(path, file, { upsert: true, contentType: file.type, cacheControl: "3600" });
    if (up.error) return { status: "error" };
    const { data, error } = await supabase.from("profiles").update({ avatar_path: path }).eq("id", userId).select("id");
    if (error || !data?.length) return { status: "error" };
    if (previousPath && previousPath !== path) await supabase.storage.from(AVATAR_BUCKET).remove([previousPath]);
    return { status: "ok", path };
  } catch {
    return { status: "error" };
  }
}

/** Clears the profile's photo reference first, then deletes the file. */
export async function removeAvatar(userId: string, path: string): Promise<AvatarResult> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase.from("profiles").update({ avatar_path: null }).eq("id", userId).select("id");
    if (error || !data?.length) return { status: "error" };
    await supabase.storage.from(AVATAR_BUCKET).remove([path]);
    return { status: "ok", path: null };
  } catch {
    return { status: "error" };
  }
}
