import { redirect } from "next/navigation";
import { staffPage } from "@/lib/staff/page";
import { staffPath } from "@/lib/staff/config";

type Props = { params: Promise<{ lang: string; id: string }> };

/** The project detail view was a design preview with invented data; it is not connected yet, so send people to the real list. */
export default async function StaffProjectDetail({ params }: Props) {
  const { lang } = await staffPage(params, "projects");
  redirect(staffPath(lang, "projects"));
}
