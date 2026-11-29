"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCheck,
  CircleAlert,
  Layers,
  LoaderCircle,
  Sparkles,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { api, errorMessage } from "@/lib/api";
import type { Investigation, Overview, SampleOrder } from "@/types/workspace";
import { useAccount } from "./shell";
import {
  ErrorNotice,
  LoadingNotice,
  PageHeading,
  Panel,
  StatusPill,
  useResource,
} from "./shared";

const questions = [
  "Why is order #4821 delayed?",
  "Why is order #4822 held?",
  "How many orders are in the database?",
];

export function OverviewPage() {
  const { account } = useAccount();
  const { data, error, reload } = useResource<Overview>("workspace");
  const orders = useResource<SampleOrder[]>("workspace/orders");
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [askError, setAskError] = useState("");
  const lock = useRef(false);
  const router = useRouter();
  const canAsk = data?.ai_available && data.remaining_questions > 0;
  async function ask(value: string) {
    if (!value.trim() || lock.current || !canAsk) return;
    lock.current = true;
    setBusy(true);
    setAskError("");
    setQuestion(value);
    try {
      const result = await api<Investigation>("workspace/investigations", {
        method: "POST",
        body: JSON.stringify({ question: value.trim() }),
      });
      router.push(`/workspace/investigations/${result.id}`);
    } catch (cause) {
      setAskError(errorMessage(cause));
    } finally {
      lock.current = false;
      setBusy(false);
      reload();
    }
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    void ask(question);
  }
  return (
    <>
      <PageHeading title={`A clearer picture, ${account.name.split(" ")[0]}.`}>
        Ask a business question, follow the source records, and keep your
        findings in one place.
      </PageHeading>
      {error && <ErrorNotice message={error} retry={reload} />}
      {!data && !error && <LoadingNotice />}
      {data && (
        <>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 md:gap-4 mb-6">
            {[
              {
                label: "Stored orders",
                value: data.metrics.orders,
                icon: Layers,
                color: "text-violet-700 bg-violet-50",
              },
              {
                label: "Fulfilled",
                value: data.metrics.fulfilled,
                icon: CheckCheck,
                color: "text-emerald-700 bg-emerald-50",
              },
              {
                label: "Need attention",
                value: data.metrics.needs_attention,
                icon: CircleAlert,
                color: "text-amber-700 bg-amber-50",
              },
              {
                label: "Active order value",
                value: new Intl.NumberFormat("en-US", {
                  style: "currency",
                  currency: "USD",
                  maximumFractionDigits: 0,
                }).format(data.metrics.order_value_cents / 100),
                icon: Wallet,
                color: "text-blue-700 bg-blue-50",
              },
            ].map(({ label, value, icon: Icon, color }) => (
              <Panel key={label} className="!p-4 md:!p-5">
                <div className={`inline-flex p-2.5 rounded-xl ${color}`}>
                  <Icon size={20} />
                </div>
                <p className="mt-4 text-3xl font-semibold tracking-tight">
                  {value}
                </p>
                <p className="mt-2 text-sm text-[#786483]">{label}</p>
              </Panel>
            ))}
          </div>
          <Panel className="!bg-[linear-gradient(120deg,#fff,#f7f0ff_70%,#f0fafa)] mb-6 !border-[#d9c7f0]">
            <div className="flex gap-3 items-start">
              <span className="rounded-xl bg-[#eaddff] p-3 text-[#7d3fc2]">
                <Sparkles size={24} />
              </span>
              <div>
                <h2 className="text-xl font-bold">
                  What would you like to understand?
                </h2>
                <p className="mt-2 text-sm text-[#746180] leading-relaxed">
                  A real AI investigation over a small, fictional business
                  dataset. Every answer includes the evidence returned by its
                  tools.
                </p>
              </div>
            </div>
            <form onSubmit={submit} aria-busy={busy} className="mt-5">
              <label className="sr-only" htmlFor="live-question">
                Ask a business question
              </label>
              <textarea
                id="live-question"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                maxLength={2000}
                rows={3}
                disabled={busy}
                className="w-full rounded-xl border border-[#cbb3e6] bg-white/90 p-4 text-base resize-y min-h-28 outline-none focus:ring-2 focus:ring-violet-300"
                placeholder="Why is order #4821 delayed?"
              />
              <div className="flex flex-wrap items-center justify-between gap-3 mt-3">
                <p className="text-xs text-[#786483]">
                  {question.length}/2,000 characters ·{" "}
                  {data.remaining_questions} questions available
                </p>
                <Button
                  disabled={busy || !question.trim() || !canAsk}
                  type="submit"
                >
                  {busy ? (
                    <>
                      <LoaderCircle className="animate-spin" size={18} />
                      Investigating…
                    </>
                  ) : (
                    <>
                      <Sparkles size={18} />
                      Investigate
                    </>
                  )}
                </Button>
              </div>
            </form>
            {busy && (
              <p role="status" className="text-sm text-[#6c438a] mt-4">
                Reading source records and checking the answer’s evidence. This
                may take a minute. You can find the result later in
                Investigations.
              </p>
            )}
            {!data.ai_available && (
              <p
                role="status"
                className="mt-4 rounded-xl bg-white p-4 text-sm text-[#765e86]"
              >
                AI is currently unavailable. Your account, source records, and
                saved investigations still work.
              </p>
            )}
            {data.ai_available && data.remaining_questions === 0 && (
              <p role="status" className="mt-4 text-sm text-[#765e86]">
                You’ve used today’s question allowance. You can still inspect
                records and revisit saved answers.
              </p>
            )}
            {askError && (
              <div className="mt-4">
                <ErrorNotice message={askError} />
                <Link
                  href="/workspace/history"
                  className="inline-block text-sm text-violet-700 mt-2 underline"
                >
                  Check whether the investigation was saved
                </Link>
              </div>
            )}
            <div className="flex flex-wrap gap-2 mt-5">
              {questions.map((item) => (
                <button
                  key={item}
                  disabled={busy || !canAsk}
                  onClick={() => void ask(item)}
                  className="rounded-full border border-[#ddcfec] bg-white/80 px-3 py-2 text-sm text-[#754d91] hover:bg-violet-50 disabled:opacity-50"
                >
                  {item}
                </button>
              ))}
            </div>
          </Panel>
          <div className="grid xl:grid-cols-[1.25fr_1fr] gap-6">
            <Panel>
              <div className="flex items-center justify-between gap-3 mb-4">
                <h2 className="text-lg font-semibold">Orders to investigate</h2>
                <Link
                  href="/workspace/data"
                  className="text-sm text-violet-700 hover:underline"
                >
                  All records
                </Link>
              </div>
              {orders.error && (
                <ErrorNotice message={orders.error} retry={orders.reload} />
              )}
              <div className="space-y-3">
                {orders.data
                  ?.filter((order) =>
                    ["awaiting_stock", "address_review"].includes(order.status),
                  )
                  .map((order) => (
                    <Link
                      href={`/workspace/data?order=${order.external_order_id}`}
                      key={order.external_order_id}
                      className="block p-4 rounded-xl border border-[#e9e1f0] hover:bg-violet-50"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <strong className="text-sm">
                          Order #{order.external_order_id}
                        </strong>
                        <StatusPill status={order.status} />
                      </div>
                      <p className="text-sm text-[#786483] mt-2">
                        {order.customer}
                      </p>
                      <p className="text-xs text-[#746180] mt-2">
                        {order.records.length} source records available
                      </p>
                    </Link>
                  ))}
              </div>
            </Panel>
            <Panel>
              <div className="flex items-center justify-between gap-3 mb-4">
                <h2 className="text-lg font-semibold">
                  Your recent investigations
                </h2>
                <Link
                  href="/workspace/history"
                  className="text-sm text-violet-700 hover:underline"
                >
                  View all
                </Link>
              </div>
              {data.recent.length ? (
                <div className="space-y-3">
                  {data.recent.map((item) => (
                    <Link
                      key={item.id}
                      href={`/workspace/investigations/${item.id}`}
                      className="block rounded-xl border border-[#e9e1f0] p-4 hover:bg-violet-50"
                    >
                      <p className="font-medium text-sm leading-relaxed">
                        {item.question}
                      </p>
                      <div className="mt-2 flex items-center gap-2">
                        <StatusPill
                          status={item.result?.status || item.state}
                        />
                        <span className="text-xs text-[#786483]">
                          {new Date(
                            item.created_at * 1000,
                          ).toLocaleDateString()}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="py-6 text-center">
                  <Sparkles size={28} className="mx-auto text-[#a27abb] mb-3" />
                  <p className="font-medium">Your first insight starts here</p>
                  <p className="mt-2 text-sm text-[#786483] leading-relaxed">
                    Ask a question above. Its answer and evidence will be saved
                    automatically.
                  </p>
                </div>
              )}
            </Panel>
          </div>
          <p className="mt-6 text-xs text-[#746180] leading-relaxed">
            Fictional snapshot · November 24, 2026 · USD · No external business
            accounts connected. Active order value excludes cancelled orders and
            is not recognized revenue.
          </p>
        </>
      )}
    </>
  );
}
