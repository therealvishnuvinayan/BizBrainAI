import { redirect } from "next/navigation";
import { currentAccount } from "@/lib/backend";
import { WorkspaceShell } from "@/components/workspace/shell";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

export default async function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const account = await currentAccount();
  if (!account) redirect("/?signin=1");
  return <WorkspaceShell account={account}>{children}</WorkspaceShell>;
}
