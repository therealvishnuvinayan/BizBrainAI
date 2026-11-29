"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bookmark, Download, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/primitives";
import { api, errorMessage } from "@/lib/api";
import type { Investigation } from "@/types/workspace";
import {
  AnswerContent,
  ErrorNotice,
  LoadingNotice,
  PageHeading,
  Panel,
  StatusPill,
  useResource,
} from "./shared";

export function InvestigationPage({ id }: { id: string }) {
  const { data, setData, error, reload } = useResource<Investigation>(
    `workspace/investigations/${id}`,
  );
  const [actionError, setActionError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  useEffect(() => {
    if (data?.state !== "running") return;
    const timer = setInterval(reload, 5000);
    return () => clearInterval(timer);
  }, [data?.state, reload]);
  async function bookmark() {
    if (!data) return;
    setBusy(true);
    setActionError("");
    try {
      setData(
        await api<Investigation>(`workspace/investigations/${id}`, {
          method: "PATCH",
          body: JSON.stringify({ bookmarked: !data.bookmarked }),
        }),
      );
    } catch (cause) {
      setActionError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    setBusy(true);
    setActionError("");
    try {
      await api(`workspace/investigations/${id}`, { method: "DELETE" });
      router.replace("/workspace/history");
    } catch (cause) {
      setActionError(errorMessage(cause));
      setConfirmDelete(false);
    } finally {
      setBusy(false);
    }
  }
  function download() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `bizbrain-investigation-${id}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <>
      <Link
        href="/workspace/history"
        className="inline-block text-sm text-violet-700 mb-5 hover:underline"
      >
        All investigations
      </Link>
      <PageHeading title="Follow the evidence">
        A saved answer from your workspace, with the records and tool activity
        behind it.
      </PageHeading>
      {error && <ErrorNotice message={error} retry={reload} />}
      {!data && !error && <LoadingNotice />}
      {data && (
        <Panel>
          <div className="flex flex-wrap justify-between gap-4 mb-6">
            <div>
              <p className="text-xs text-[#746180] mb-2">
                {new Date(data.created_at * 1000).toLocaleString()}
              </p>
              <h2 className="text-xl md:text-2xl font-semibold leading-relaxed break-words">
                {data.question}
              </h2>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={bookmark}
                disabled={busy}
                aria-pressed={data.bookmarked}
              >
                <Bookmark
                  size={16}
                  fill={data.bookmarked ? "currentColor" : "none"}
                />
                {data.bookmarked ? "Bookmarked" : "Bookmark"}
              </Button>
              <Button variant="outline" onClick={download}>
                <Download size={16} />
                Export JSON
              </Button>
              <Button
                variant="outline"
                onClick={() => setConfirmDelete(true)}
                disabled={busy}
              >
                <Trash2 size={16} />
                Delete
              </Button>
            </div>
          </div>
          {actionError && (
            <div className="mb-4">
              <ErrorNotice message={actionError} />
            </div>
          )}
          {data.result ? (
            <AnswerContent result={data.result} />
          ) : data.state === "running" ? (
            <LoadingNotice message="This investigation is still running. The result will appear here automatically." />
          ) : (
            <p className="text-[#746180]">
              This investigation was interrupted before an answer could be
              saved. You can start a new question from the overview.
            </p>
          )}
          <Link
            href="/workspace"
            className="inline-block mt-7 text-sm font-semibold text-violet-700 hover:underline"
          >
            Ask another question
          </Link>
        </Panel>
      )}
      <Modal
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this investigation?"
        description="This removes the saved answer and its evidence from your account."
      >
        <div className="flex justify-end gap-3">
          <Button
            variant="outline"
            onClick={() => setConfirmDelete(false)}
            disabled={busy}
          >
            Keep investigation
          </Button>
          <Button onClick={remove} disabled={busy}>
            {busy ? "Deleting…" : "Delete investigation"}
          </Button>
        </div>
      </Modal>
    </>
  );
}

export function HistoryPage() {
  const [offset, setOffset] = useState(0);
  const { data, error, reload } = useResource<{
    items: Investigation[];
    has_more: boolean;
  }>(`workspace/investigations?limit=20&offset=${offset}`);
  const [search, setSearch] = useState("");
  const [savedOnly, setSavedOnly] = useState(false);
  const items = data?.items.filter(
    (item) =>
      (!savedOnly || item.bookmarked) &&
      item.question.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <>
      <PageHeading title="Your investigations">
        Revisit an answer, inspect its sources, or pick up where you left off.
        Only you can see these investigations.
      </PageHeading>
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <label className="flex flex-1 min-w-48 items-center gap-3 bg-white border border-[#e2d8ed] rounded-xl px-4">
          <Search size={18} className="text-[#746180]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search investigations on this page"
            placeholder="Search this page…"
            className="w-full bg-transparent text-base outline-none py-3"
          />
        </label>
        <button
          onClick={() => setSavedOnly(!savedOnly)}
          aria-pressed={savedOnly}
          className={`rounded-xl border px-4 py-3 text-sm ${savedOnly ? "bg-violet-100 border-violet-300 text-violet-800" : "bg-white border-[#e2d8ed]"}`}
        >
          Bookmarks only
        </button>
      </div>
      {error && <ErrorNotice message={error} retry={reload} />}
      {!data && !error && <LoadingNotice />}
      {data && (
        <Panel>
          {items?.length ? (
            <div className="divide-y divide-[#ece5f3]">
              {items.map((item) => (
                <Link
                  key={item.id}
                  href={`/workspace/investigations/${item.id}`}
                  className="block py-5 first:pt-0 last:pb-0 group"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="font-semibold text-base leading-relaxed group-hover:text-violet-700">
                      {item.question}
                    </h2>
                    {item.bookmarked && (
                      <Bookmark
                        size={18}
                        fill="currentColor"
                        className="text-violet-600 shrink-0"
                        aria-label="Bookmarked"
                      />
                    )}
                  </div>
                  <p className="line-clamp-2 mt-2 text-sm text-[#786483] leading-relaxed">
                    {item.result?.answer ||
                      (item.state === "running"
                        ? "Investigation in progress…"
                        : "Investigation interrupted.")}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <StatusPill status={item.result?.status || item.state} />
                    <span className="text-xs text-[#746180]">
                      {new Date(item.created_at * 1000).toLocaleString()}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="py-10 text-center">
              <h2 className="text-xl font-semibold">
                {search || savedOnly
                  ? "No matching investigations"
                  : "A fresh page for your findings"}
              </h2>
              <p className="text-[#786483] text-sm mt-3">
                {search || savedOnly
                  ? "Try another search or turn off the bookmark filter."
                  : "Ask your first question to start building an evidence trail."}
              </p>
              <Link
                href="/workspace"
                className="inline-block text-violet-700 font-medium mt-5"
              >
                Ask a question
              </Link>
            </div>
          )}
        </Panel>
      )}
      {(offset > 0 || data?.has_more) && (
        <div className="flex justify-between mt-5">
          <Button
            variant="outline"
            disabled={!offset}
            onClick={() => setOffset(Math.max(0, offset - 20))}
          >
            Previous
          </Button>
          <span className="text-sm text-[#786483] self-center">
            Page {offset / 20 + 1}
          </span>
          <Button
            variant="outline"
            disabled={!data?.has_more}
            onClick={() => setOffset(offset + 20)}
          >
            Next
          </Button>
        </div>
      )}
    </>
  );
}
