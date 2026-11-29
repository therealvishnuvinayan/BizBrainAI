"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Eye,
  EyeOff,
  FlaskConical,
  LoaderCircle,
  LockKeyhole,
  Mail,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { api, errorMessage } from "@/lib/api";

const inputClass = "w-full min-w-0 bg-transparent outline-none text-base py-3";
const fieldClass =
  "flex items-center gap-3 mt-2 px-3.5 border border-[#dcd5eb] rounded-xl bg-white focus-within:ring-2 focus-within:ring-violet-300 text-[#756988]";

export function AccountForm() {
  const [mode, setMode] = useState<"signin" | "create">("signin");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      await api(`auth/${mode === "create" ? "register" : "login"}`, {
        method: "POST",
        body: JSON.stringify({
          email: form.get("email"),
          password: form.get("password"),
          ...(mode === "create" ? { name: form.get("name") } : {}),
        }),
      });
      router.push("/workspace");
      router.refresh();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div
        className="flex rounded-xl border border-[#e5e0f4] p-1.5 gap-1.5"
        role="group"
        aria-label="Account options"
      >
        {(["signin", "create"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            disabled={busy}
            aria-pressed={mode === tab}
            onClick={() => {
              setMode(tab);
              setError("");
            }}
            className={`flex-1 rounded-lg py-3 text-sm font-semibold ${mode === tab ? "bg-[#e9e0ff] text-[#6624f5]" : "text-[#695d7e] hover:bg-violet-50"}`}
          >
            {tab === "signin" ? "Sign in" : "Create account"}
          </button>
        ))}
      </div>
      <h2 className="text-3xl font-bold tracking-tight mt-7">
        {mode === "signin"
          ? "Welcome back to BizBrain AI"
          : "Make room for clearer answers"}
      </h2>
      <p className="text-base text-[#64627f] mt-3 leading-relaxed">
        {mode === "signin"
          ? "Your investigations, evidence, and ideas. All in one place."
          : "Create your private workspace and investigate a fictional business with real AI."}
      </p>
      <form onSubmit={submit} className="mt-6 space-y-4" aria-busy={busy}>
        {mode === "create" && (
          <label className="block text-sm font-medium">
            Full name
            <span className={fieldClass}>
              <UserRound size={18} aria-hidden="true" />
              <input
                className={inputClass}
                name="name"
                autoComplete="name"
                placeholder="Your name"
                required
                maxLength={80}
                disabled={busy}
              />
            </span>
          </label>
        )}
        <label className="block text-sm font-medium">
          Email
          <span className={fieldClass}>
            <Mail size={18} aria-hidden="true" />
            <input
              className={inputClass}
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              required
              maxLength={254}
              disabled={busy}
            />
          </span>
        </label>
        <label className="block text-sm font-medium">
          Password
          <span className={fieldClass}>
            <LockKeyhole size={18} aria-hidden="true" />
            <input
              className={inputClass}
              name="password"
              aria-label="Password"
              type={visible ? "text" : "password"}
              autoComplete={
                mode === "create" ? "new-password" : "current-password"
              }
              placeholder={
                mode === "create"
                  ? "At least 12 characters"
                  : "Enter your password"
              }
              required
              minLength={mode === "create" ? 12 : 1}
              maxLength={128}
              disabled={busy}
            />
            <button
              type="button"
              className="p-2 shrink-0"
              onClick={() => setVisible(!visible)}
              aria-label={visible ? "Hide password" : "Show password"}
            >
              {visible ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </span>
        </label>
        {mode === "create" && (
          <p className="text-sm text-[#695d7e] leading-relaxed">
            Use a password of 12 or more characters. Email is your sign-in
            identifier; this portfolio app does not send verification or
            recovery emails.
          </p>
        )}
        {error && (
          <p
            role="alert"
            className="rounded-xl bg-red-50 border border-red-200 p-3 text-sm text-red-800"
          >
            {error}
          </p>
        )}
        <Button type="submit" disabled={busy} className="w-full min-h-12">
          {busy && (
            <LoaderCircle
              size={18}
              className="animate-spin"
              aria-hidden="true"
            />
          )}
          {busy
            ? "Please wait…"
            : mode === "signin"
              ? "Sign in to BizBrain AI"
              : "Create your account"}
        </Button>
      </form>
      <p className="flex items-center justify-center gap-2 mt-4 text-xs text-[#756988]">
        <LockKeyhole size={14} />
        Private account · Fictional business data
      </p>
      <Link
        href="/demo/overview"
        className="flex items-center gap-4 mt-7 p-4 rounded-xl bg-[#f3efff] border border-[#e4d8fc] hover:bg-[#ece3ff]"
      >
        <FlaskConical size={26} className="text-[#7137f5]" />
        <span>
          <strong className="block text-sm">Explore Demo Workspace</strong>
          <span className="text-sm text-[#695d7e]">
            Take a guided look. No account needed.
          </span>
        </span>
      </Link>
    </>
  );
}
