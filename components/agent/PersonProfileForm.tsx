"use client";

import { ProfileForm } from "@/components/account/ProfileForm";
import type { Profile } from "@/lib/data/profile";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { createClient } from "@/lib/supabase/client";

/** The member's own profile form, saving through the agent's function (which checks the assignment and logs it). */
export function PersonProfileForm({ personId, profile, fixed, dict }: { personId: string; profile: Profile; fixed: boolean; dict: Pick<Dictionary, "join" | "form" | "accountPage" | "agent" | "portal"> }) {
  return (
    <ProfileForm
      userId={personId}
      profile={profile}
      dict={{ join: dict.join, form: dict.form, profile: dict.accountPage.member.profile }}
      portal={{ title: dict.agent.view.profileTitle, intro: dict.agent.view.profileText, privacy: dict.agent.view.hidden, cancel: dict.portal.profilePage.cancel }}
      locked={fixed ? ["phone", "fullName", "gender"] : ["phone"]}
      onSave={async (v) => {
        const { error } = await createClient().rpc("agent_update_client_profile", { p_client: personId, p_full_name: v.fullName, p_gender: v.gender, p_region: v.region, p_district: v.district, p_ward: v.ward, p_village: v.village, p_occupation: v.occupation });
        return { status: error ? "error" : "ok" };
      }}
    />
  );
}
