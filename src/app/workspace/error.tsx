"use client";
import Link from "next/link";
import { Button } from "@/components/ui/button";
export default function WorkspaceError({ reset }: { reset: () => void }) {
  return (
    <div className="p-8 max-w-xl mx-auto space-y-5">
      <h1 className="text-2xl font-bold">The workspace couldn’t load</h1>
      <p className="text-base text-[#695478]">
        The service may be restarting. Your saved investigations will be here
        when it reconnects.
      </p>
      <Button onClick={reset}>Try again</Button>
      <Link href="/" className="block text-violet-700">
        Back to sign in
      </Link>
    </div>
  );
}
