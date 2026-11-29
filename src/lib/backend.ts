import "server-only";
import { cookies } from "next/headers";
import type { Account } from "@/types/workspace";

export function backendUrl() {
  return (process.env.BIZBRAIN_API_URL || "http://127.0.0.1:8000").replace(
    /\/$/,
    "",
  );
}

export async function currentAccount(): Promise<Account | null> {
  const token = (await cookies()).get("bizbrain_session")?.value;
  if (!token) return null;
  const response = await fetch(`${backendUrl()}/api/v1/auth/me`, {
    headers: { Cookie: `bizbrain_session=${encodeURIComponent(token)}` },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (response.status === 401) return null;
  if (!response.ok)
    throw new Error("The workspace service is temporarily unavailable.");
  return response.json();
}
