import { ProjectDetail } from "@/components/staff/preview/ProjectDetail";
import { staffMetadata, staffPage } from "@/lib/staff/page";

type Props = { params: Promise<{ lang: string; id: string }> };
export const generateMetadata = ({ params }: Props) => staffMetadata(params, "projects");

/** One project: DESIGN PREVIEW with demonstration data (nothing is read from or written to the database). */
export default async function StaffProjectDetail({ params }: Props) {
  const { lang } = await staffPage(params, "projects");
  const { id } = await params;
  return <ProjectDetail lang={lang} id={id} />;
}
