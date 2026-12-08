import "server-only";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth/staff";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { staffPath, type StaffSectionKey } from "@/lib/staff/config";

type Params = Promise<{ lang: string }>;

export async function staffMetadata(params: Params, key: StaffSectionKey): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).staff.nav[key] } : {};
}

/** Every admin page starts here: the language, the staff gate (call it in each page) and the header's parts. */
export async function staffPage(params: Params, key: StaffSectionKey) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const gate = await requireStaff(lang);
  const dict = getDictionary(lang);
  const s = dict.staff;
  const header = {
    crumbLabel: s.panel.crumbLabel,
    home: { label: s.nav.dashboard, href: staffPath(lang, "dashboard") },
    title: key === "dashboard" ? s.dash.title : s.nav[key],
    text: s.panel.text[key === "membership" ? "dashboard" : key],
  };
  return { lang, dict, s, p: s.panel, header, ...gate };
}
