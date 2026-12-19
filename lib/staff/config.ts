import { BarChart3, Briefcase, FolderKanban, ClipboardList, FileText, HandCoins, Handshake, IdCard, LayoutDashboard, ScrollText, Settings, ShieldCheck, Sprout, Store, UsersRound, Wallet, type LucideIcon } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";

/**
 * Staff and admin navigation, in the agreed order. `ready: true` pages show an honest "not built yet" page.
 * `permission` is documentation only: the database functions enforce every permission, never this list.
 */
/** The sidebar groups, in order. "dashboard" is one item shown on its own; the others are collapsible. */
export const STAFF_NAV_GROUPS = ["dashboard", "people", "finance", "operations", "projects", "admin"] as const;
export type StaffNavGroup = (typeof STAFF_NAV_GROUPS)[number];

export const STAFF_SECTIONS = [
  { key: "dashboard", slug: "dashboard", Icon: LayoutDashboard, ready: true, permission: "dashboard.view", group: "dashboard" },
  { key: "membership", slug: "membership", Icon: IdCard, ready: true, permission: "admission.record, members.view", group: "people" },
  { key: "payments", slug: "payments", Icon: Wallet, ready: true, permission: null, group: "finance" },
  { key: "farmers", slug: "farmers", Icon: Sprout, ready: true, permission: null, group: "people" },
  { key: "jobs", slug: "jobs", Icon: Briefcase, ready: true, permission: "jobs.view, jobs.create", group: "operations" },
  { key: "requests", slug: "requests", Icon: ClipboardList, ready: true, permission: "services.manage", group: "operations" },
  { key: "documents", slug: "documents", Icon: FileText, ready: true, permission: "documents.manage", group: "operations" },
  { key: "listings", slug: "listings", Icon: Store, ready: true, permission: "marketplace.manage", group: "operations" },
  { key: "providers", slug: "providers", Icon: Handshake, ready: true, permission: "providers.manage", group: "operations" },
  { key: "projects", slug: "projects", Icon: FolderKanban, ready: true, permission: null, group: "projects" },
  { key: "funding", slug: "funding", Icon: HandCoins, ready: true, permission: "funding.manage, funding.verify", group: "finance" },
  { key: "staff", slug: "staff", Icon: ShieldCheck, ready: true, permission: null, group: "admin" },
  { key: "agents", slug: "agents", Icon: UsersRound, ready: true, permission: "agents.manage", group: "people" },
  { key: "reports", slug: "reports", Icon: BarChart3, ready: true, permission: "reports.export", group: "admin" },
  { key: "audit", slug: "system-activities", Icon: ScrollText, ready: true, permission: null, group: "admin" },
  { key: "settings", slug: "settings", Icon: Settings, ready: true, permission: null, group: "admin" },
] as const satisfies readonly { key: string; slug: string; Icon: LucideIcon; ready: boolean; permission: string | null; group: StaffNavGroup }[];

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
  "jobs.view", "jobs.create", "jobs.edit", "jobs.publish", "jobs.close",
] as const;
