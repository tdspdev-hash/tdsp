import { Activity, BarChart3, ClipboardList, FileText, HandCoins, Handshake, IdCard, LayoutDashboard, ScrollText, Settings, ShieldCheck, Sprout, Store, UsersRound, Wallet, type LucideIcon } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";

/**
 * Staff and admin navigation, in the agreed order. `ready: true` pages show an honest "not built yet" page.
 * `permission` is documentation only: the database functions enforce every permission, never this list.
 */
export const STAFF_SECTIONS = [
  { key: "dashboard", slug: "dashboard", Icon: LayoutDashboard, ready: true, permission: "dashboard.view" },
  { key: "membership", slug: "membership", Icon: IdCard, ready: true, permission: "admission.record, members.view" },
  { key: "payments", slug: "payments", Icon: Wallet, ready: true, permission: null },
  { key: "farmers", slug: "farmers", Icon: Sprout, ready: true, permission: null },
  { key: "requests", slug: "requests", Icon: ClipboardList, ready: true, permission: "services.manage" },
  { key: "documents", slug: "documents", Icon: FileText, ready: true, permission: "documents.manage" },
  { key: "listings", slug: "listings", Icon: Store, ready: true, permission: "marketplace.manage" },
  { key: "providers", slug: "providers", Icon: Handshake, ready: true, permission: "providers.manage" },
  { key: "funding", slug: "funding", Icon: HandCoins, ready: true, permission: "funding.manage, funding.verify" },
  { key: "staff", slug: "staff", Icon: ShieldCheck, ready: true, permission: null },
  { key: "agents", slug: "agents", Icon: UsersRound, ready: true, permission: "agents.manage" },
  { key: "reports", slug: "reports", Icon: BarChart3, ready: true, permission: "reports.export" },
  { key: "audit", slug: "audit", Icon: ScrollText, ready: true, permission: null },
  { key: "monitoring", slug: "monitoring", Icon: Activity, ready: true, permission: null },
  { key: "settings", slug: "settings", Icon: Settings, ready: true, permission: null },
] as const satisfies readonly { key: string; slug: string; Icon: LucideIcon; ready: boolean; permission: string | null }[];

export type StaffSectionKey = (typeof STAFF_SECTIONS)[number]["key"];
export const staffPath = (lang: Locale, slug: string) => `/${lang}/staff/${slug}`;
/** The one sign-in link for staff, admins and the super admin (their power comes from the database, not from the link). */
export const staffLoginPath = (lang: Locale) => `/${lang}/staff/login`;

export const APPLICATION_STATUSES = ["submitted", "approved", "needs_correction", "rejected"] as const;
export const MEMBER_STATUSES = ["active", "suspended", "ended"] as const;
export const CATEGORIES = ["kawaida", "hai", "premium"] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];
export type MemberStatus = (typeof MEMBER_STATUSES)[number];
export type Category = (typeof CATEGORIES)[number];

/** Permission names that exist in the database (migrations 0008b-0017), offered in Staff & Permissions. */
export const PERMISSION_KEYS = [
  "admission.record", "agents.manage", "applicant_private.view", "members.view", "members.manage", "membership.category.assign", "membership.status.manage",
  "services.manage", "documents.manage", "marketplace.manage", "providers.manage", "businesses.review", "reference.manage", "dashboard.view",
  "reports.export", "training.manage", "entitlements.configure", "entitlements.approve", "funding.manage", "funding.verify",
] as const;
