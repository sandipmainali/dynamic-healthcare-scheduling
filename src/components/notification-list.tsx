"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/src/lib/api";
import { describeNotification, formatRelativeTime } from "@/src/lib/notification-copy";
import { Pill, ui } from "@/src/components/ui";

type NotificationRow = {
  id: string;
  templateKey: string;
  payload: Record<string, unknown>;
  readAt: string | null;
  createdAt: string;
};

const toneLabel = { success: "Update", warning: "Needs attention", info: "Info" } as const;
const toneColor = { success: "green", warning: "amber", info: "teal" } as const;

export function NotificationList({
  notifications,
  archivedNotifications,
  unreadCount,
  readCount,
  inboxNextCursor,
  archivedNextCursor,
}: {
  notifications: NotificationRow[];
  archivedNotifications: NotificationRow[];
  unreadCount: number;
  readCount: number;
  inboxNextCursor: string | null;
  archivedNextCursor: string | null;
}) {
  const router = useRouter();
  const [folder, setFolder] = useState<"inbox" | "archived">("inbox");
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [showArchiveReadConfirmation, setShowArchiveReadConfirmation] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const rows = folder === "inbox" ? notifications : archivedNotifications;
  const nextCursor = folder === "inbox" ? inboxNextCursor : archivedNextCursor;
  const dataKey = [
    folder,
    unreadCount,
    readCount,
    notifications[0]?.id ?? "",
    notifications[0]?.readAt ?? "",
    archivedNotifications[0]?.id ?? "",
    archivedNotifications[0]?.readAt ?? "",
  ].join(":");

  async function markRead(id: string) {
    setPendingId(id);
    setError(null);
    try {
      await api(`/api/v1/notifications/${id}/read`, { method: "POST" });
      startTransition(() => router.refresh());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to update notification");
    } finally {
      setPendingId(null);
    }
  }

  async function markAll() {
    setPendingId("all");
    setError(null);
    try {
      await api("/api/v1/notifications/read-all", { method: "POST" });
      startTransition(() => router.refresh());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to update notifications");
    } finally {
      setPendingId(null);
    }
  }

  async function archiveRead() {
    setPendingId("archive-read");
    setError(null);
    try {
      await api("/api/v1/notifications/archive-read", { method: "POST" });
      setShowArchiveReadConfirmation(false);
      setFolder("archived");
      startTransition(() => router.refresh());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to archive read notifications");
    } finally {
      setPendingId(null);
    }
  }

  async function archiveOne(id: string) {
    setPendingId(id);
    setError(null);
    try {
      await api(`/api/v1/notifications/${id}/archive`, { method: "POST" });
      startTransition(() => router.refresh());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to archive notification");
    } finally {
      setPendingId(null);
    }
  }

  async function restoreOne(id: string) {
    setPendingId(id);
    setError(null);
    try {
      await api(`/api/v1/notifications/${id}/restore`, { method: "POST" });
      startTransition(() => router.refresh());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to restore notification");
    } finally {
      setPendingId(null);
    }
  }

  return (
    <div className="space-y-4">
      {error ? <p role="alert" className="rounded-lg border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-900">{error}</p> : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Notification folders" className="inline-flex rounded-lg border border-(--line) bg-white p-1">
          <button
            type="button"
            disabled={pendingId !== null}
            aria-pressed={folder === "inbox"}
            onClick={() => setFolder("inbox")}
            className={`min-h-10 rounded-md px-4 text-sm font-semibold ${folder === "inbox" ? "bg-teal-800 text-white" : "text-slate-700 hover:bg-slate-100"}`}
          >
            Inbox
          </button>
          <button
            type="button"
            disabled={pendingId !== null}
            aria-pressed={folder === "archived"}
            onClick={() => setFolder("archived")}
            className={`min-h-10 rounded-md px-4 text-sm font-semibold ${folder === "archived" ? "bg-teal-800 text-white" : "text-slate-700 hover:bg-slate-100"}`}
          >
            Archived
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {folder === "inbox" && unreadCount > 0 ? (
            <button type="button" disabled={pendingId !== null} onClick={() => void markAll()} className={ui.secondary}>
              {pendingId === "all" ? "Marking…" : `Mark all as read (${unreadCount})`}
            </button>
          ) : null}
          {folder === "inbox" && readCount > 0 ? (
            <button
              type="button"
              disabled={pendingId !== null}
              onClick={() => setShowArchiveReadConfirmation((visible) => !visible)}
              className={ui.secondary}
            >
              Clear read notifications ({readCount})
            </button>
          ) : null}
        </div>
      </div>

      {showArchiveReadConfirmation && folder === "inbox" ? (
        <section aria-labelledby="archive-read-heading" className="rounded-2xl border border-slate-300 bg-white p-4 sm:p-5">
          <h2 id="archive-read-heading" className="text-lg font-semibold text-slate-950">Archive read notifications?</h2>
          <p className="mt-2 text-sm text-slate-700">
            This moves all read notifications from your inbox to Archived. You can restore them later.
          </p>
          <p className="mt-1 text-sm text-slate-700">
            Appointment, payment, and email-delivery records are not deleted or changed.
          </p>
          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" disabled={pendingId !== null} onClick={() => setShowArchiveReadConfirmation(false)} className={ui.secondary}>
              Cancel
            </button>
            <button
              type="button"
              disabled={pendingId !== null}
              onClick={() => void archiveRead()}
              className="min-h-11 rounded-lg bg-teal-800 px-5 text-sm font-semibold text-white hover:bg-teal-900 disabled:cursor-wait disabled:opacity-60"
            >
              {pendingId === "archive-read" ? "Archiving…" : "Archive read notifications"}
            </button>
          </div>
        </section>
      ) : null}

      <NotificationFolder
        key={dataKey}
        folder={folder}
        initialRows={rows}
        initialCursor={nextCursor}
        pendingId={pendingId}
        setPendingId={setPendingId}
        setError={setError}
        onMarkRead={markRead}
        onArchive={archiveOne}
        onRestore={restoreOne}
      />
    </div>
  );
}

function NotificationFolder({
  folder,
  initialRows,
  initialCursor,
  pendingId,
  setPendingId,
  setError,
  onMarkRead,
  onArchive,
  onRestore,
}: {
  folder: "inbox" | "archived";
  initialRows: NotificationRow[];
  initialCursor: string | null;
  pendingId: string | null;
  setPendingId: (id: string | null) => void;
  setError: (message: string | null) => void;
  onMarkRead: (id: string) => Promise<void>;
  onArchive: (id: string) => Promise<void>;
  onRestore: (id: string) => Promise<void>;
}) {
  const [rows, setRows] = useState(initialRows);
  const [cursor, setCursor] = useState(initialCursor);

  async function loadMore() {
    if (!cursor) return;
    setPendingId("load-more");
    setError(null);
    try {
      const page = await api<{ notifications: NotificationRow[]; nextCursor: string | null }>(
        `/api/v1/notifications?folder=${folder}&cursor=${encodeURIComponent(cursor)}`,
      );
      setRows((current) => [...current, ...page.notifications]);
      setCursor(page.nextCursor);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load more notifications");
    } finally {
      setPendingId(null);
    }
  }

  return (
    <>
      <ul className="space-y-3">
        {rows.map((row) => {
          const view = describeNotification(row.templateKey, row.payload);
          return (
            <li key={row.id} className={`rounded-2xl border p-4 sm:p-5 ${row.readAt ? "border-(--line) bg-white" : "border-teal-400 bg-teal-50"}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-semibold text-slate-900">{view.title}</h2>
                    <Pill tone={toneColor[view.tone]}>{toneLabel[view.tone]}</Pill>
                    {!row.readAt ? <Pill tone="slate">Unread</Pill> : null}
                  </div>
                  {view.body ? <p className="mt-1 text-sm text-slate-800">{view.body}</p> : null}
                  <p className="mt-1 text-xs text-slate-700">
                    <time dateTime={row.createdAt}>{formatRelativeTime(row.createdAt)}</time>
                  </p>
                  {view.href ? (
                    <Link href={view.href} className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-teal-800 underline">
                      {view.href.startsWith("/appointments") ? "View appointment" : "Open"}
                    </Link>
                  ) : null}
                </div>
                <div className="flex items-start gap-2">
                  {folder === "inbox" && !row.readAt ? (
                    <button type="button" disabled={pendingId !== null} onClick={() => void onMarkRead(row.id)} className={ui.secondary}>
                      {pendingId === row.id ? "Marking…" : "Mark as read"}
                    </button>
                  ) : null}
                  <details className="relative">
                    <summary
                      aria-label={`Actions for ${view.title}`}
                      className="flex h-11 w-11 cursor-pointer list-none items-center justify-center rounded-lg border border-(--line) bg-white text-slate-700 hover:bg-slate-100 [&::-webkit-details-marker]:hidden"
                    >
                      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
                        <circle cx="5" cy="12" r="1.8" />
                        <circle cx="12" cy="12" r="1.8" />
                        <circle cx="19" cy="12" r="1.8" />
                      </svg>
                    </summary>
                    <div className="absolute right-0 z-10 mt-1 min-w-48 rounded-lg border border-slate-200 bg-white p-1 shadow-lg">
                      {folder === "inbox" ? (
                        <button
                          type="button"
                          disabled={pendingId !== null}
                          onClick={() => void onArchive(row.id)}
                          className="min-h-11 w-full rounded-md px-3 text-left text-sm font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-60"
                        >
                          Archive notification
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={pendingId !== null}
                          onClick={() => void onRestore(row.id)}
                          className="min-h-11 w-full rounded-md px-3 text-left text-sm font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-60"
                        >
                          Restore to inbox
                        </button>
                      )}
                    </div>
                  </details>
                </div>
              </div>
            </li>
          );
        })}
        {!rows.length ? (
          <li className="rounded-2xl border border-dashed border-slate-400 bg-white p-6 text-center text-sm text-slate-700">
            {folder === "inbox"
              ? "Your inbox is clear. Archived notifications remain available in Archived."
              : "No archived notifications."}
          </li>
        ) : null}
      </ul>
      {cursor ? (
        <div className="flex justify-center">
          <button type="button" disabled={pendingId !== null} onClick={() => void loadMore()} className={ui.secondary}>
            {pendingId === "load-more" ? "Loading…" : "Load older notifications"}
          </button>
        </div>
      ) : null}
    </>
  );
}
