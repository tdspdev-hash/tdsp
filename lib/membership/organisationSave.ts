"use client";

import { organisationUploadAction } from "@/app/actions/agent";
import type { OrganisationValues } from "@/components/shared/OrganisationFields";
import { idDocExtension, sniffIdDocument } from "@/lib/membership/idDocument";
import { createClient } from "@/lib/supabase/client";
import { ORGANISATION_BUCKET } from "@/lib/validation/organisation";

export type OrganisationSave = "ok" | "file" | "locked" | "failed";

/** Uploads the files to private storage, then saves through the database function. An agent passes personId. */
export async function saveOrganisation(v: OrganisationValues, personId?: string): Promise<OrganisationSave> {
  try {
    const supabase = createClient();
    const bucket = supabase.storage.from(ORGANISATION_BUCKET);
    const owner = personId ?? (await supabase.auth.getUser()).data.user?.id;
    if (!owner) return "failed";
    const upload = async (file: File) => {
      if (!(await sniffIdDocument(file))) throw new Error("file");
      if (personId) {
        const slot = await organisationUploadAction(personId, file.type);
        if (!slot || (await bucket.uploadToSignedUrl(slot.path, slot.token, file, { contentType: file.type })).error) throw new Error("upload");
        return slot.path;
      }
      const path = `${owner}/${crypto.randomUUID()}.${idDocExtension(file.type)}`;
      if ((await bucket.upload(path, file, { contentType: file.type })).error) throw new Error("upload");
      return path;
    };
    const org = { org_type: v.orgType, name: v.name, registration_number: v.registrationNumber, registered_on: v.registeredOn, certificate_path: await upload(v.certificate), authorisation_path: await upload(v.authorisation) };
    const reps = [];
    for (const r of v.representatives) {
      reps.push({ full_name: r.fullName, role_title: r.role, phone: `+255${r.phone}`, id_type: r.idType, id_number: r.idNumber, photo_path: await upload(r.photo), id_document_path: await upload(r.idDocument) });
    }
    const { error } = personId
      ? await supabase.rpc("agent_save_client_organisation" as never, { p_client: personId, p_org: org, p_reps: reps } as never)
      : await supabase.rpc("save_my_organisation" as never, { p_org: org, p_reps: reps } as never);
    return !error ? "ok" : /details_locked/.test(error.message) ? "locked" : "failed";
  } catch (e) {
    return (e as Error).message === "file" ? "file" : "failed";
  }
}
