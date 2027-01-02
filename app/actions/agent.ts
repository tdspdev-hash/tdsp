"use server";

import { randomUUID } from "node:crypto";
import { getCurrentUser } from "@/lib/auth/server";
import { getMyRoles, isAdminRole } from "@/lib/data/staff";
import { isPersonId } from "@/lib/agent/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { ID_DOC_TYPES, idDocExtension } from "@/lib/membership/idDocument";
import { MEMBERSHIP_FEATURES } from "@/lib/membership/features";
import { PHOTO_BUCKET, PHOTO_TYPES, photoExtension } from "@/lib/membership/photo";
import { getAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { createRegisterSchema, type RegisterValues } from "@/lib/validation/auth";
import { ORGANISATION_BUCKET } from "@/lib/validation/organisation";

/**
 * Agent-assisted registration. Creating an account needs the Auth admin API, so it happens here on the server, and
 * only for an active agent with a free place. The database re-checks the limit under a lock when it links the person.
 */
export type RegisterPersonResult =
  | { status: "ok"; personId: string }
  | { status: "invalid" | "limit" | "phone_used" | "id_used" | "email_used" | "not_agent" | "not_configured" | "error" };

/** True for a signed-in administrator. The database functions check the same again. */
async function isAdministrator(userId: string) {
  return isAdminRole(await getMyRoles(userId));
}

/** With asStaff an administrator registers the person: email is required, and nobody is linked to an agent. */
export async function registerPersonAction(input: Omit<RegisterValues, "photo">, asStaff = false): Promise<RegisterPersonResult> {
  const user = await getCurrentUser();
  if (!user || (asStaff && !(await isAdministrator(user.id)))) return { status: "not_agent" };
  const admin = getAdminClient();
  if (!admin) return { status: "not_configured" };
  const parsed = createRegisterSchema(getDictionary("en").join.errors, { assisted: true, skipPhoto: true }).safeParse({ ...input, photo: null, password: "", confirmPassword: "" });
  if (!parsed.success) return { status: "invalid" };
  const v = parsed.data;
  const phone = `+255${v.phone.replace(/[\s-]/g, "").replace(/^0/, "")}`;
  const email = v.email.trim().toLowerCase();

  // Without an email the person could never sign in to send their payment receipt.
  if (asStaff && !email) return { status: "invalid" };
  const ids = { p_phone: phone, p_id_type: MEMBERSHIP_FEATURES.identification ? v.idType : null, p_id_number: MEMBERSHIP_FEATURES.identification ? v.idNumber.trim() : null };
  const check = asStaff
    ? await (await createClient()).rpc("admin_check_new_person" as never, ids as never) as { data: string | null; error: unknown }
    : await admin.rpc("agent_check_new_person", { p_agent: user.id, ...ids });
  if (check.error) return { status: "error" };
  if (check.data !== "ok") return { status: check.data as "limit" | "phone_used" | "id_used" | "not_agent" };

  // The person's own email, or else their own phone number. Never an invented address, and never a password.
  const created = await admin.auth.admin.createUser({
    ...(email ? { email } : { phone }),
    user_metadata: {
      full_name: v.fullName, gender: v.gender, phone, adult: v.adult, region: v.region, district: v.district, ward: v.ward,
      village: v.village || null, occupation: v.occupation || null, applicant_type: v.applicantType,
      applicant_type_other: v.applicantType === "other" ? v.applicantTypeOther : null, requested_category: v.membershipCategory,
      ...(MEMBERSHIP_FEATURES.dateOfBirth ? { date_of_birth: v.dateOfBirth } : {}),
      ...(MEMBERSHIP_FEATURES.identification ? { id_type: v.idType, id_number: v.idNumber.trim() } : {}),
    },
  });
  if (created.error || !created.data.user) {
    const code = created.error?.code ?? "";
    return { status: code === "email_exists" ? "email_used" : code === "phone_exists" ? "phone_used" : "error" };
  }
  const personId = created.data.user.id;
  if (asStaff) return { status: "ok", personId };
  const linked = await admin.rpc("agent_link_client", { p_agent: user.id, p_client: personId });
  if (linked.error) {
    await admin.auth.admin.deleteUser(personId); // only the account created a moment ago, which nothing else refers to
    return { status: linked.error.message.includes("agent_limit") ? "limit" : "error" };
  }
  return { status: "ok", personId };
}

/** A one-off upload address in the private photo bucket, for an assigned person only. */
export async function personPhotoUploadAction(personId: string, type: string, asStaff = false): Promise<{ path: string; token: string } | null> {
  if (!isPersonId(personId) || !(PHOTO_TYPES as readonly string[]).includes(type)) return null;
  if (asStaff) {
    const user = await getCurrentUser();
    if (!user || !(await isAdministrator(user.id))) return null;
  } else if ((await (await createClient()).rpc("agent_owns_client", { p_client: personId })).error) return null;
  const admin = getAdminClient();
  if (!admin) return null;
  const path = `${personId}/${randomUUID()}.${photoExtension(type)}`;
  const { data, error } = await admin.storage.from(PHOTO_BUCKET).createSignedUploadUrl(path);
  return error || !data ? null : { path, token: data.token };
}

/** Records the uploaded photograph. The database checks the assignment, the path and the stored file. */
export async function personPhotoSavedAction(personId: string, path: string, asStaff = false): Promise<boolean> {
  const user = await getCurrentUser();
  const admin = getAdminClient();
  if (!user || !admin || !isPersonId(personId)) return false;
  const { error } = asStaff
    ? await (await createClient()).rpc("admin_register_applicant_photo" as never, { p_user: personId, p_path: path } as never)
    : await admin.rpc("agent_register_client_photo", { p_agent: user.id, p_client: personId, p_path: path });
  return !error;
}

/** A one-off upload address for a group/NGO certificate or representative photo, for an assigned person only. */
export async function organisationUploadAction(personId: string, type: string): Promise<{ path: string; token: string } | null> {
  if (!isPersonId(personId) || !(ID_DOC_TYPES as readonly string[]).includes(type)) return null;
  const owns = await (await createClient()).rpc("agent_owns_client", { p_client: personId });
  const admin = getAdminClient();
  if (owns.error || owns.data !== true || !admin) return null;
  const path = `${personId}/${randomUUID()}.${idDocExtension(type)}`;
  const { data, error } = await admin.storage.from(ORGANISATION_BUCKET).createSignedUploadUrl(path);
  return error || !data ? null : { path, token: data.token };
}
