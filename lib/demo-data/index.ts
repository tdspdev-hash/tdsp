import "server-only";
/** Single entry point for frontend demonstration data. See README.md for how a Supabase provider replaces it. */
export { demoDataOn, type DemoFeature } from "./gate";
export { getDemoUsage, type DemoUsage } from "./dashboard";
export { getDemoMembershipDocuments, type DemoMembershipDoc } from "./membership";
export { demoNotificationsEnabled } from "@/lib/notifications/demo";
export { demoMarketsEnabled } from "@/lib/markets/demo";
export { demoTrainingEnabled } from "@/lib/training/demo";
export { demoDocumentsEnabled } from "@/lib/member-documents/demo";
export { demoEnabled as demoServiceRequestsEnabled } from "@/lib/service-requests/demo";
