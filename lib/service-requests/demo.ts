import "server-only";
import { demoDataOn } from "@/lib/demo-data/gate";
import { SERVICE_TYPES, type RequestStatus, type ServiceRequest, type ServiceType } from "./config";
import type { MembershipCategoryKey } from "@/lib/membership/categories";

/**
 * DEMONSTRATION fixtures for the Maombi ya Huduma layout. They live only in this file: nothing here is ever written
 * to Supabase, and nothing here is a real request, an approved service or an entitlement.
 * Demo mode needs an explicit opt-in AND must not run in production: it is refused whenever VERCEL_ENV is "production".
 * Even then the fixture set is chosen from the member's SERVER-verified category, never from the browser.
 */
export const demoEnabled = () => demoDataOn("SERVICE_REQUESTS");

/** Which types each demo category sees (illustration only; Kawaida < Hai < Premium). */
const DEMO_TYPES: Record<MembershipCategoryKey, readonly ServiceType[]> = {
  kawaida: ["membership", "training"],
  hai: ["membership", "training", "project", "other"],
  premium: SERVICE_TYPES,
};
export const demoAllowedTypes = (c: MembershipCategoryKey | null): ServiceType[] => (c ? [...DEMO_TYPES[c]] : []);

const r = (n: number, type: ServiceType, subject: string, status: RequestStatus, stage: string | null, day: string, description: string): ServiceRequest => ({
  id: `demo-${n}`,
  reference: `SRV/${String(n).padStart(4, "0")}/2026`,
  type,
  subject,
  description,
  status,
  stage,
  createdAt: `${day}T09:00:00Z`,
  updatedAt: `${day}T09:00:00Z`,
  demoHistory: [{ at: `${day}T09:00:00Z`, status: "submitted" }, ...(status === "submitted" ? [] : [{ at: `${day}T15:00:00Z`, status }])],
});

const KAWAIDA: ServiceRequest[] = [
  r(3, "membership", "Cheti cha Uanachama", "completed", "Imekamilika", "2026-12-02", "Naomba cheti cha uanachama wangu (maonyesho)."),
  r(2, "training", "Usajili wa Mafunzo", "in_review", "Inasubiri tathmini", "2026-11-28", "Ombi la kusajiliwa kwenye mafunzo ya jumla (maonyesho)."),
  r(1, "membership", "Uthibitisho wa Uanachama", "rejected", "Haikukidhi vigezo", "2026-11-25", "Ombi la barua ya uthibitisho (maonyesho)."),
];
const HAI: ServiceRequest[] = [
  r(8, "membership", "Cheti cha Uanachama", "completed", "Imekamilika", "2026-12-02", "Naomba cheti cha uanachama wangu (maonyesho)."),
  r(7, "membership", "Uthibitisho wa Uanachama", "in_review", "Inachakatwa", "2026-11-30", "Ombi la barua ya uthibitisho (maonyesho)."),
  r(6, "training", "Usajili wa Mafunzo", "completed", "Imekamilika", "2026-11-28", "Usajili wa mafunzo ya jumla (maonyesho)."),
  r(5, "other", "Msaada wa Kiufundi", "rejected", "Haikukidhi vigezo", "2026-11-25", "Ombi la msaada wa kiufundi (maonyesho)."),
  r(4, "project", "Maombi ya Ushiriki wa Mradi", "in_progress", "Inasubiri tathmini", "2026-11-20", "Nia ya kushiriki mradi (maonyesho)."),
  r(3, "other", "Msaada wa Kiufundi: Fomu", "submitted", null, "2026-11-18", "Msaada wa kujaza fomu (maonyesho)."),
  r(2, "training", "Usajili wa Mafunzo ya Pili", "in_progress", "Inashughulikiwa", "2026-11-15", "Usajili wa mafunzo (maonyesho)."),
  r(1, "membership", "Taarifa za Uanachama", "completed", "Imekamilika", "2026-11-10", "Ombi la taarifa (maonyesho)."),
];
const PREMIUM: ServiceRequest[] = [
  r(9, "financial_linkage", "Uunganishaji wa Huduma za Fedha (Financial Linkage)", "in_review", "Inasubiri tathmini", "2026-12-02", "TDSP huunganisha tu; haitoi mikopo (maonyesho)."),
  r(8, "market", "Uunganishaji wa Masoko", "in_progress", "Inashughulikiwa", "2026-12-01", "Ombi la kuunganishwa na masoko (maonyesho)."),
  r(7, "project", "Maombi ya Ushiriki wa Mradi", "completed", "Imekamilika", "2026-11-30", "Ushiriki wa mradi (maonyesho)."),
  r(6, "membership", "Cheti cha Uanachama", "completed", "Imekamilika", "2026-11-28", "Cheti cha uanachama (maonyesho)."),
  r(5, "other", "Msaada wa Kiufundi", "rejected", "Haikukidhi vigezo", "2026-11-25", "Msaada wa kiufundi (maonyesho)."),
  r(4, "training", "Usajili wa Mafunzo", "in_progress", "Inashughulikiwa", "2026-11-20", "Usajili wa mafunzo (maonyesho)."),
  r(3, "other", "Ushauri wa Kitaalamu", "submitted", null, "2026-11-18", "Ombi la ushauri (maonyesho)."),
  r(2, "financial_linkage", "Uunganishaji wa Huduma za Fedha: Awamu ya Pili", "completed", "Imekamilika", "2026-11-12", "Maonyesho."),
  r(1, "membership", "Uthibitisho wa Uanachama", "completed", "Imekamilika", "2026-11-10", "Maonyesho."),
];
const FIXTURES: Record<MembershipCategoryKey, ServiceRequest[]> = { kawaida: KAWAIDA, hai: HAI, premium: PREMIUM };
export const demoRequests = (c: MembershipCategoryKey | null): ServiceRequest[] => (c ? FIXTURES[c] : []);
