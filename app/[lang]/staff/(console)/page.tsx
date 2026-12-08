import { notFound, redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth/staff";
import { isLocale } from "@/lib/i18n/config";
import { staffPath } from "@/lib/staff/config";

export default async function StaffIndex({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { access } = await requireStaff(lang);
  redirect(staffPath(lang, access.overview ? "dashboard" : "membership"));
}
