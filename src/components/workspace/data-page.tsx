"use client";
import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Database, Search } from "lucide-react";
import type { SampleOrder } from "@/types/workspace";
import {
  ErrorNotice,
  LoadingNotice,
  PageHeading,
  Panel,
  SourceDetails,
  StatusPill,
  useResource,
} from "./shared";

export function DataPage() {
  const params = useSearchParams();
  const { data, error, reload } =
    useResource<SampleOrder[]>("workspace/orders");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(params.get("order") || "4821");
  const order = data?.find((item) => item.external_order_id === selected);
  const filtered = data?.filter((item) =>
    `${item.external_order_id} ${item.customer} ${item.status}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  return (
    <>
      <PageHeading title="The story behind the answer">
        Explore the same stored records the AI reads. All records belong to a
        fictional business snapshot from November 24, 2026.
      </PageHeading>
      {error && <ErrorNotice message={error} retry={reload} />}
      {!data && !error && <LoadingNotice />}
      {data && (
        <div className="grid xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] gap-6 items-start">
          <Panel>
            <label className="flex items-center gap-2 rounded-xl border border-[#e2d8ed] px-3 mb-4">
              <Search size={18} className="text-[#746180]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search orders"
                placeholder="Order, customer, or status…"
                className="w-full py-3 outline-none bg-transparent text-base"
              />
            </label>
            <p className="text-xs text-[#746180] mb-3">
              {filtered?.length} of {data.length} orders
            </p>
            <div className="space-y-2">
              {filtered?.map((item) => (
                <button
                  key={item.external_order_id}
                  aria-pressed={item.external_order_id === selected}
                  onClick={() => setSelected(item.external_order_id)}
                  className={`block text-left w-full rounded-xl border p-4 ${item.external_order_id === selected ? "border-[#c8aae8] bg-[#f6efff]" : "border-[#e9e1f0] hover:bg-[#faf7fd]"}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-sm">
                      Order #{item.external_order_id}
                    </strong>
                    <StatusPill status={item.status} />
                  </div>
                  <div className="flex flex-wrap justify-between gap-2 text-sm text-[#786483] mt-2">
                    <span>{item.customer}</span>
                    <span>
                      {new Intl.NumberFormat("en-US", {
                        style: "currency",
                        currency: "USD",
                      }).format(item.value_cents / 100)}
                    </span>
                  </div>
                </button>
              ))}
            </div>
            {filtered?.length === 0 && (
              <p className="text-sm text-[#786483] py-8 text-center">
                No orders match this search.
              </p>
            )}
          </Panel>
          {order && (
            <Panel>
              <div className="flex gap-3 items-start mb-5">
                <span className="p-2.5 rounded-xl bg-violet-100 text-violet-700">
                  <Database size={22} />
                </span>
                <div>
                  <h2 className="text-xl font-semibold">
                    Order #{order.external_order_id}
                  </h2>
                  <p className="text-sm text-[#786483] mt-1">
                    {order.customer} · {order.records.length} source records
                  </p>
                </div>
              </div>
              <dl className="text-sm grid grid-cols-2 gap-3 mb-6">
                <div>
                  <dt className="text-[#746180]">Created</dt>
                  <dd className="mt-1">
                    {new Date(order.created_at).toLocaleDateString()}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#746180]">Promised dispatch</dt>
                  <dd className="mt-1">
                    {new Date(order.promised_dispatch_at).toLocaleDateString()}
                  </dd>
                </div>
              </dl>
              <div className="space-y-3">
                {order.records.map((record) => (
                  <SourceDetails key={record.record_id} record={record} />
                ))}
              </div>
              <p className="mt-5 text-sm text-[#786483] leading-relaxed">
                Source records describe this snapshot. The AI cannot send
                messages, change stock, or dispatch orders.
              </p>
              <Link
                href="/workspace"
                className="inline-block mt-4 text-sm font-medium text-violet-700 hover:underline"
              >
                Investigate with AI
              </Link>
            </Panel>
          )}
        </div>
      )}
    </>
  );
}
