"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Check, Database, LoaderCircle } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import type { AIResponse, SourceRecord } from "@/types/workspace";

export function useResource<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => {
    setError("");
    setVersion((v) => v + 1);
  }, []);
  useEffect(() => {
    let current = true;
    const controller = new AbortController();
    api<T>(path, { signal: controller.signal })
      .then((value) => {
        if (current) {
          setData(value);
          setError("");
        }
      })
      .catch((cause) => {
        if (current) setError(errorMessage(cause));
      });
    return () => {
      current = false;
      controller.abort();
    };
  }, [path, version]);
  return {
    data,
    setData,
    error,
    reload,
  };
}
export function Panel({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-2xl border border-[#e8dff0] bg-white p-5 md:p-6 shadow-[0_3px_14px_#40207004] ${className}`}
    >
      {children}
    </section>
  );
}
export function PageHeading({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="mb-7">
      <p className="uppercase text-xs font-semibold tracking-[.16em] text-[#8053b6] mb-3">
        Summit Outdoor Co.
      </p>
      <h1 className="text-3xl md:text-4xl font-bold tracking-tight">{title}</h1>
      <p className="mt-3 text-base text-[#746180] leading-relaxed max-w-2xl">
        {children}
      </p>
    </div>
  );
}
export function ErrorNotice({
  message,
  retry,
}: {
  message: string;
  retry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
    >
      {message}
      {retry && (
        <button className="ml-3 font-semibold underline" onClick={retry}>
          Try again
        </button>
      )}
    </div>
  );
}
export function LoadingNotice({
  message = "Loading your workspace…",
}: {
  message?: string;
}) {
  return (
    <p role="status" className="flex items-center gap-3 py-8 text-[#746180]">
      <LoaderCircle size={20} className="animate-spin" />
      {message}
    </p>
  );
}
export function StatusPill({ status }: { status: string }) {
  const good = ["answered", "fulfilled", "succeeded", "complete"].includes(
    status,
  );
  const bad = ["error", "unavailable", "timeout", "interrupted"].includes(
    status,
  );
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${good ? "bg-emerald-50 text-emerald-800" : bad ? "bg-red-50 text-red-800" : "bg-amber-50 text-amber-900"}`}
    >
      {status.replaceAll("_", " ")}
    </span>
  );
}
export function SourceDetails({ record }: { record: SourceRecord }) {
  return (
    <details className="rounded-xl border border-[#e7dfee] bg-[#fdfbff] p-4">
      <summary className="cursor-pointer text-sm font-semibold text-[#573078]">
        {record.record_id}{" "}
        <span className="font-normal text-[#7c6a87]">· {record.source}</span>
      </summary>
      <p className="mt-3 text-sm leading-relaxed">{record.summary}</p>
      <dl className="mt-3 grid gap-2">
        {Object.entries(record.fields).map(([key, value]) => (
          <div
            key={key}
            className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] gap-3 text-sm"
          >
            <dt className="text-[#7b6886] break-words">
              {key.replaceAll("_", " ")}
            </dt>
            <dd className="break-words">{String(value)}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
export function AnswerContent({ result }: { result: AIResponse }) {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <StatusPill status={result.status} />
        <span className="text-xs text-[#7b6886]">
          {result.evidence.length} evidence result
          {result.evidence.length !== 1 && "s"}
        </span>
      </div>
      <p className="text-base leading-8 whitespace-pre-wrap break-words">
        {result.answer}
      </p>
      {result.evidence.length > 0 && (
        <div>
          <h3 className="flex items-center gap-2 font-semibold mb-3">
            <Database size={18} className="text-[#8353bb]" />
            Evidence you can inspect
          </h3>
          <div className="space-y-3">
            {result.evidence.map((evidence, index) => {
              const records = evidence.result.records as
                SourceRecord[] | undefined;
              return (
                <div
                  key={evidence.call_id}
                  className="rounded-xl border border-[#e8dff0] p-4"
                >
                  <p className="text-sm font-semibold mb-2">
                    {index + 1}. {evidence.tool.replaceAll("_", " ")}
                  </p>
                  {records ? (
                    <div className="grid gap-2">
                      {records.map((record) => (
                        <SourceDetails key={record.record_id} record={record} />
                      ))}
                    </div>
                  ) : (
                    <pre className="text-sm whitespace-pre-wrap break-all text-[#685474] overflow-auto">
                      {JSON.stringify(evidence.result, null, 2)}
                    </pre>
                  )}
                  <p className="text-xs mt-3 text-[#746180] break-all">
                    Evidence reference: {evidence.call_id}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}
      {result.tool_activity.length > 0 && (
        <details className="rounded-xl border border-[#e8dff0] p-4">
          <summary className="text-sm font-semibold cursor-pointer">
            Tool activity · {result.tool_activity.length} calls
          </summary>
          <ul className="mt-3 space-y-3">
            {result.tool_activity.map((activity, index) => (
              <li
                key={`${activity.call_id}-${index}`}
                className="flex flex-wrap items-center gap-2 text-sm"
              >
                {activity.status === "succeeded" && (
                  <Check size={15} className="text-emerald-700" />
                )}
                <span>{activity.tool.replaceAll("_", " ")}</span>
                <StatusPill status={activity.status} />
                {activity.error_code && (
                  <span>{activity.error_code.replaceAll("_", " ")}</span>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
      {result.limitations.length > 0 && (
        <div className="rounded-xl bg-[#f6f2fa] p-4">
          <h3 className="text-sm font-semibold mb-2">Scope & limitations</h3>
          <ul className="list-disc pl-4 space-y-2 text-sm text-[#705d7e] leading-relaxed">
            {result.limitations.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
