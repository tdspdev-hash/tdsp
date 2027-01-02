import { personPhotoSavedAction, personPhotoUploadAction } from "@/app/actions/agent";
import { checkPhoto, PHOTO_BUCKET, sniffPhoto } from "@/lib/membership/photo";
import { createClient } from "@/lib/supabase/client";

/** The file goes from the browser straight to private storage (it is too large to pass through a server action). */
export async function uploadPersonPhoto(personId: string, file: File, asStaff = false): Promise<boolean> {
  try {
    if (checkPhoto(file) !== "ok" || !(await sniffPhoto(file))) return false;
    const slot = await personPhotoUploadAction(personId, file.type, asStaff);
    if (!slot) return false;
    const { error } = await createClient().storage.from(PHOTO_BUCKET).uploadToSignedUrl(slot.path, slot.token, file, { contentType: file.type });
    return !error && (await personPhotoSavedAction(personId, slot.path, asStaff));
  } catch {
    return false;
  }
}
