import { InvestigationPage } from "@/components/workspace/investigations";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <InvestigationPage id={id} />;
}
