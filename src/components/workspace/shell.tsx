"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Database,
  FlaskConical,
  History,
  Home,
  LogOut,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { Brand } from "@/components/ui/brand";
import { api, errorMessage } from "@/lib/api";
import type { Account } from "@/types/workspace";

const AccountContext = createContext<{
  account: Account;
  update: (account: Account) => void;
} | null>(null);
export function useAccount() {
  const value = useContext(AccountContext);
  if (!value) throw new Error("Account context is required");
  return value;
}

const navigation = [
  { href: "/workspace", label: "Overview", icon: Home },
  { href: "/workspace/history", label: "Investigations", icon: History },
  { href: "/workspace/data", label: "Source records", icon: Database },
  { href: "/workspace/settings", label: "Account", icon: Settings },
];

export function WorkspaceShell({
  account: initial,
  children,
}: {
  account: Account;
  children: ReactNode;
}) {
  const [account, update] = useState(initial);
  const [error, setError] = useState("");
  const [leaving, setLeaving] = useState(false);
  const path = usePathname();
  const router = useRouter();
  useEffect(() => {
    const expired = () => {
      router.replace("/?expired=1");
      router.refresh();
    };
    window.addEventListener("bizbrain:session-expired", expired);
    return () =>
      window.removeEventListener("bizbrain:session-expired", expired);
  }, [router]);
  async function logout() {
    setLeaving(true);
    setError("");
    try {
      await api("auth/logout", { method: "POST" });
      router.replace("/");
      router.refresh();
    } catch (cause) {
      setError(errorMessage(cause));
      setLeaving(false);
    }
  }
  return (
    <AccountContext.Provider value={{ account, update }}>
      <div className="min-h-svh bg-[#f8f7fc] text-[#282038] lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
        <a
          href="#workspace-content"
          className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-white focus:p-4"
        >
          Skip to content
        </a>
        <aside className="border-b lg:border-b-0 lg:border-r border-[#e8e1f2] bg-[#fcfbff] lg:sticky lg:top-0 lg:h-svh flex flex-col p-5 lg:p-6 gap-6">
          <Brand />
          <div className="hidden lg:flex items-center gap-3 rounded-xl border border-[#e6dcef] bg-white p-3">
            <span className="rounded-lg bg-violet-100 p-2 text-violet-700">
              <FlaskConical size={20} />
            </span>
            <div>
              <p className="text-sm font-semibold">Summit Outdoor Co.</p>
              <p className="text-xs text-[#756582] mt-1">Fictional business</p>
            </div>
          </div>
          <nav
            aria-label="Workspace navigation"
            className="flex gap-2 overflow-x-auto lg:flex-col"
          >
            {navigation.map(({ href, label, icon: Icon }) => {
              const active =
                path === href ||
                (href === "/workspace/history" &&
                  path.startsWith("/workspace/investigations/"));
              return (
                <Link
                  href={href}
                  key={href}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-3 text-sm font-medium ${active ? "bg-[#ece3ff] text-[#692ed1]" : "text-[#6a5b7b] hover:bg-[#f1ebf9]"}`}
                >
                  <Icon size={18} />
                  {label}
                </Link>
              );
            })}
          </nav>
          <div className="lg:mt-auto hidden lg:block text-sm text-[#73617f] leading-relaxed p-3 rounded-xl bg-[#f2edf9]">
            <ShieldCheck size={20} className="text-[#7742c2] mb-2" />
            <p>
              Your investigations are private. The sample business records are
              shared.
            </p>
            <Link
              href="/demo/overview"
              className="block mt-3 text-[#6c2ec8] font-medium hover:underline"
            >
              Explore the guided demo
            </Link>
          </div>
        </aside>
        <div className="min-w-0">
          <header className="flex items-center justify-between gap-3 px-5 lg:px-10 py-4 bg-white/80 border-b border-[#ebe4f1]">
            <span className="text-sm text-[#756582]">Your workspace</span>
            <div className="flex items-center gap-3">
              <span className="hidden sm:block text-sm font-medium">
                {account.name}
              </span>
              <span
                aria-hidden="true"
                className="grid place-items-center w-9 h-9 rounded-full bg-[#e9dffc] text-[#7137c7] font-semibold"
              >
                {account.name.slice(0, 1).toUpperCase()}
              </span>
              <button
                disabled={leaving}
                onClick={logout}
                className="inline-flex gap-2 items-center text-sm text-[#695478] hover:text-[#6323c2] p-2"
                aria-label="Sign out"
              >
                <LogOut size={18} />
                <span className="hidden sm:inline">
                  {leaving ? "Signing out…" : "Sign out"}
                </span>
              </button>
            </div>
          </header>
          {error && (
            <p
              role="alert"
              className="m-5 rounded-xl p-3 bg-red-50 text-red-800"
            >
              {error}
            </p>
          )}
          <main
            id="workspace-content"
            className="max-w-7xl mx-auto p-5 md:p-8 lg:p-10"
          >
            {children}
          </main>
        </div>
      </div>
    </AccountContext.Provider>
  );
}
