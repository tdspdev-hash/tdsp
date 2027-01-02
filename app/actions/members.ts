"use server";

import { getCurrentUser } from "@/lib/auth/server";
import { getMyRoles, isAdminRole } from "@/lib/data/staff";
import { isPersonId } from "@/lib/agent/config";
import { getAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type DeletePersonResult = "ok" | "files_left" | "staff" | "own" | "history" | "forbidden" | "failed";

/**
 * Deletes a person through the database function (administrators only, checked there too), then removes the files in
 * their own folder of every bucket. "files_left" means the records are gone but some file could not be removed.
 */
export async function deletePersonAction(id: string): Promise<DeletePersonResult> {
  const user = await getCurrentUser();
  if (!user || !isPersonId(id) || !isAdminRole(await getMyRoles(user.id))) return "forbidden";
  const { data, error } = await (await createClient()).rpc("admin_delete_person" as never, { p_id: id } as never);
  if (error) {
    if (error.message.includes("staff_account")) return "staff";
    if (error.message.includes("own_account")) return "own";
    if (error.message.includes("append-only")) return "history";
    return error.code === "42501" ? "forbidden" : "failed";
  }
  const personId = data as string;
  const admin = getAdminClient();
  if (!admin) return "files_left";
  const buckets = await admin.storage.listBuckets();
  if (buckets.error) return "files_left";
  let clean = true;
  for (const b of buckets.data) {
    const listed = await admin.storage.from(b.id).list(personId, { limit: 1000 });
    if (listed.error) clean = false;
    else if (listed.data.length && (await admin.storage.from(b.id).remove(listed.data.map((f) => `${personId}/${f.name}`))).error) clean = false;
  }
  return clean ? "ok" : "files_left";
}
