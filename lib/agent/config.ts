import type { Locale } from "@/lib/i18n/config";

export const agentPath = (lang: Locale, slug = "dashboard") => `/${lang}/agent/${slug}`;
/** The root of one assigned person's assisted view. The database checks the assignment; this is only an address. */
export const personPath = (lang: Locale, id: string) => `/${lang}/agent/people/${id}`;
export const isPersonId = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
