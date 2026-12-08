import { redirect } from "next/navigation";
import { personPage } from "@/lib/agent/page";

export default async function PersonIndex({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { base } = await personPage(params);
  redirect(`${base}/dashboard`);
}
