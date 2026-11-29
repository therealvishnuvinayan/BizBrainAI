"use client";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { api, errorMessage } from "@/lib/api";
import type { Account } from "@/types/workspace";
import { useAccount } from "./shell";
import { ErrorNotice, PageHeading, Panel } from "./shared";

const field =
  "block w-full mt-2 rounded-xl border border-[#ded3e9] bg-white px-4 py-3 text-base outline-none focus:ring-2 focus:ring-violet-300";
export function SettingsPage() {
  const { account, update } = useAccount();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  async function profile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    const form = new FormData(event.currentTarget);
    try {
      update(
        await api<Account>("auth/profile", {
          method: "PATCH",
          body: JSON.stringify({ name: form.get("name") }),
        }),
      );
      setSuccess("Your profile has been updated.");
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }
  async function password(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData(element);
    setError("");
    setSuccess("");
    if (form.get("new_password") !== form.get("confirm")) {
      setError("The new passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      await api("auth/password", {
        method: "POST",
        body: JSON.stringify({
          current_password: form.get("current_password"),
          new_password: form.get("new_password"),
        }),
      });
      element.reset();
      setSuccess("Password changed. Your other sessions have been signed out.");
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageHeading title="Your account">
        Manage your profile and keep access to your investigations secure.
      </PageHeading>
      {error && (
        <div className="mb-5">
          <ErrorNotice message={error} />
        </div>
      )}
      {success && (
        <p
          role="status"
          className="mb-5 rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-800"
        >
          {success}
        </p>
      )}
      <div className="grid xl:grid-cols-2 gap-6 items-start">
        <Panel>
          <h2 className="text-xl font-semibold mb-5">Profile</h2>
          <form onSubmit={profile} className="space-y-5">
            <label className="block text-sm font-medium">
              Full name
              <input
                name="name"
                defaultValue={account.name}
                autoComplete="name"
                required
                maxLength={80}
                className={field}
              />
            </label>
            <div>
              <p className="text-sm font-medium">Email</p>
              <p className="mt-2 text-base text-[#786483] break-all">
                {account.email}
              </p>
              <p className="text-xs text-[#746180] mt-2">
                Your sign-in identifier. Email delivery is not enabled.
              </p>
            </div>
            <Button disabled={busy} type="submit">
              Save profile
            </Button>
          </form>
          <div className="mt-6 border-t border-[#ebe2f3] pt-5 text-sm text-[#786483] leading-relaxed">
            <p>
              Joined {new Date(account.created_at * 1000).toLocaleDateString()}
            </p>
            <p className="mt-3">
              Your saved investigations belong to your account. Business records
              are fictional and shared across the portfolio workspace.
            </p>
          </div>
        </Panel>
        <Panel>
          <h2 className="text-xl font-semibold mb-5">Change password</h2>
          <form onSubmit={password} className="space-y-5">
            <label className="block text-sm font-medium">
              Current password
              <input
                name="current_password"
                type="password"
                autoComplete="current-password"
                required
                maxLength={128}
                className={field}
              />
            </label>
            <label className="block text-sm font-medium">
              New password
              <input
                name="new_password"
                type="password"
                autoComplete="new-password"
                required
                minLength={12}
                maxLength={128}
                className={field}
              />
            </label>
            <label className="block text-sm font-medium">
              Confirm new password
              <input
                name="confirm"
                type="password"
                autoComplete="new-password"
                required
                minLength={12}
                maxLength={128}
                className={field}
              />
            </label>
            <p className="text-sm text-[#786483] leading-relaxed">
              Use at least 12 characters. Changing your password signs out all
              your other sessions.
            </p>
            <Button disabled={busy} type="submit">
              Update password
            </Button>
          </form>
        </Panel>
      </div>
    </>
  );
}
