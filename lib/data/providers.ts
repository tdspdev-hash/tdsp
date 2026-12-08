import "server-only";
import type { Locale } from "@/lib/i18n/config";
import { createPublicClient } from "@/lib/supabase/public";

export type Provider = { id: string; name: string; category: string; description: string; phone: string | null; email: string | null; verified: boolean };

/**
 * Providers staff have published. The database leaves out suspended ones and returns contacts only when the provider
 * agreed to show them. Any failure gives an empty list: the page then shows the service types as before.
 */
export async function getPublishedProviders(lang: Locale): Promise<Provider[]> {
  const supabase = createPublicClient();
  if (!supabase) return [];
  try {
    const [rows, cats] = await Promise.all([
      supabase.rpc("get_published_providers", { p_limit: 60 }),
      supabase.from("provider_categories").select("key, name_sw, name_en"),
    ]);
    if (rows.error || !rows.data) return [];
    const names = new Map((cats.data ?? []).map((c) => [c.key, lang === "sw" ? c.name_sw : c.name_en]));
    return rows.data.map((p) => ({
      id: p.id, name: p.name, category: names.get(p.category_key) ?? p.category_key,
      description: (lang === "sw" ? p.description_sw : p.description_en) ?? "",
      phone: p.contact_phone, email: p.contact_email, verified: p.verification_status === "verified",
    }));
  } catch {
    return [];
  }
}
