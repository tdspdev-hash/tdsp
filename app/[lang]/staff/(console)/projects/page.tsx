import { ProjectsAdmin } from "@/components/staff/preview/ProjectsAdmin";
import { staffMetadata, staffPage } from "@/lib/staff/page";

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ tab?: string }> };
export const generateMetadata = ({ params }: Pick<Props, "params">) => staffMetadata(params, "projects");
const TABS = ["overview", "all", "proposals", "followups", "documents"] as const;

/** Projects & Proposals: DESIGN PREVIEW. Shows demonstration data only; it reads and writes nothing (the database module is a separate approval). */
export default async function StaffProjects({ params, searchParams }: Props) {
  const { lang } = await staffPage(params, "projects");
  const { tab } = await searchParams;
  return <ProjectsAdmin lang={lang} tab={(TABS as readonly string[]).includes(tab ?? "") ? (tab as (typeof TABS)[number]) : "overview"} />;
}
