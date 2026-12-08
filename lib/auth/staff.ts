import "server-only";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/server";
import { getMyRoles, getOverview, isAdminRole, listApplications, listMembers } from "@/lib/data/staff";
import type { Locale } from "@/lib/i18n/config";
import { staffLoginPath } from "@/lib/staff/config";

export type StaffAccess = { applications: boolean; members: boolean; overview: boolean };

/**
 * Gate for every staff page. There is no "my permissions" function, so each capability is probed with the cheap
 * database call that needs it; the database (not this list) is what refuses. Nobody with no capability sees a page:
 * a member or visitor gets a plain 404, so the area is not advertised. Call it in every page, not only the layout.
 */
export async function requireStaff(lang: Locale) {
  const user = await requireUser(lang, staffLoginPath(lang));
  const [roles, a, m, o] = await Promise.all([getMyRoles(user.id), listApplications(null), listMembers(), getOverview()]);
  const access: StaffAccess = { applications: a.kind === "allowed", members: m.kind === "allowed", overview: o.kind === "allowed" };
  // A person with a staff role may hold only other permissions (service requests, documents), so a role also opens the door.
  if (!roles.length && !access.applications && !access.members && !access.overview) notFound();
  return { user, access, roles, isAdmin: isAdminRole(roles) };
}
