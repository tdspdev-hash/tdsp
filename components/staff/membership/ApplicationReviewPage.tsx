"use client";

import { useRouter } from "next/navigation";
import type { StaffApplication } from "@/lib/data/staff";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { ApplicationReview } from "./ApplicationReview";

/** The same review (tabs, cards, decision) as the Membership dialog, shown on its own page. Cancel goes back to the list. */
export function ApplicationReviewPage({ row, lang, d, privateDict, backHref }: { row: StaffApplication; lang: Locale; d: Dictionary["staff"]["membership"]; privateDict: Dictionary["staff"]["panel"]["private"]; backHref: string }) {
  const router = useRouter();
  return <ApplicationReview row={row} lang={lang} d={d} privateDict={privateDict} onClose={() => router.push(backHref)} />;
}
