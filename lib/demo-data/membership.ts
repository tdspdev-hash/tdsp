import "server-only";
import { demoDataOn } from "./gate";

export type DemoMembershipDoc = { key: "certificate" | "guide"; subtitle: string };

/**
 * Frontend demonstration of the "Nyaraka Zangu" list in the approved My Membership mockup. No file exists behind
 * these rows; the Pakua button only shows a note. A Supabase provider would return the member's real documents here.
 */
export function getDemoMembershipDocuments(memberNumber: string | null): DemoMembershipDoc[] | null {
  if (!demoDataOn("PORTAL")) return null;
  return [
    { key: "certificate", subtitle: memberNumber ?? "TDSP" },
    { key: "guide", subtitle: "TDSP Member Guide" },
  ];
}
