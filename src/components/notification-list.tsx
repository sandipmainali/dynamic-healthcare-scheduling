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

export function NotificationList({ notifications }: { notifications: NotificationRow[] }) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const unread = notifications.filter((row) => !row.readAt).length;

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

  return (
    <div className="space-y-3">
      {error ? <p role="alert" className="rounded-lg border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-900">{error}</p> : null}
      {unread > 0 ? (
        <div className="flex justify-end">
          <button type="button" disabled={pendingId === "all"} onClick={() => void markAll()} className={ui.secondary}>
            Mark all as read ({unread})
          </button>
        </div>
      ) : null}
      <ul className="space-y-3">
        {notifications.map((row) => {
          const view = describeNotification(row.templateKey, row.payload);
          return (
            <li key={row.id} className={`rounded-2xl border p-4 sm:p-5 ${row.readAt ? "border-(--line) bg-white" : "border-teal-400 bg-teal-50"}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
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
                {!row.readAt ? (
                  <button type="button" disabled={pendingId === row.id} onClick={() => void markRead(row.id)} className={ui.secondary}>
                    {pendingId === row.id ? "Marking…" : "Mark as read"}
                  </button>
                ) : null}
              </div>
            </li>
          );
        })}
        {!notifications.length ? (
          <li className="rounded-2xl border border-dashed border-slate-400 bg-white p-6 text-center text-sm text-slate-700">No notifications yet.</li>
        ) : null}
      </ul>
    </div>
  );
}
