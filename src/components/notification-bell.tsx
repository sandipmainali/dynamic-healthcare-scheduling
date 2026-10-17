"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { describeNotification, formatRelativeTime } from "@/src/lib/notification-copy";

type Item = { id: string; templateKey: string; payload: Record<string, unknown>; readAt: string | null; createdAt: string };

const POLL_MS = 45_000;

/**
 * Header bell with an unread badge. Polls only while the tab is visible, announces new arrivals to
 * screen readers through a polite live region, and caps the badge at 9+ so it never overflows.
 */
export function NotificationBell({ initialUnread = 0, inboxHref = "/notifications" }: { initialUnread?: number; inboxHref?: string }) {
  const [unread, setUnread] = useState(initialUnread);
  const [items, setItems] = useState<Item[]>([]);
  const [open, setOpen] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [loaded, setLoaded] = useState(false);
  const previous = useRef(initialUnread);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/v1/notifications?summary=1", { credentials: "include", cache: "no-store" });
      if (!response.ok) return;
      const body = (await response.json()) as { unreadCount: number; items: Item[] };
      if (body.unreadCount > previous.current) {
        setAnnouncement(`You have ${body.unreadCount} unread notification${body.unreadCount === 1 ? "" : "s"}.`);
      }
      previous.current = body.unreadCount;
      setUnread(body.unreadCount);
      setItems(body.items);
    } catch {
      /* offline: keep the last known state */
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(refresh);
  }, [refresh]);

  function toggle() {
    if (!open) void refresh().finally(() => setLoaded(true));
    setOpen((value) => !value);
  }

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && void refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    const onPointer = (event: MouseEvent) => {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onPointer);
    };
  }, [open]);

  async function markAllRead() {
    const response = await fetch("/api/v1/notifications/read-all", { method: "POST", credentials: "include" });
    if (response.ok) {
      previous.current = 0;
      setUnread(0);
      setItems((rows) => rows.map((row) => ({ ...row, readAt: row.readAt ?? new Date().toISOString() })));
    }
  }

  const badge = unread > 9 ? "9+" : String(unread);

  return (
    <div ref={root} className="relative">
      <button
        ref={trigger}
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-haspopup="true"
        aria-controls="notification-panel"
        className="relative flex h-11 w-11 items-center justify-center rounded-lg border border-(--line) text-slate-800 hover:bg-slate-100"
      >
        <span className="sr-only">{unread > 0 ? `Notifications, ${unread} unread` : "Notifications, none unread"}</span>
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
          <path d="M12 22a2.5 2.5 0 0 0 2.5-2.5h-5A2.5 2.5 0 0 0 12 22Zm7-6V11a7 7 0 0 0-5-6.7V3a2 2 0 0 0-4 0v1.3A7 7 0 0 0 5 11v5l-2 2v1h18v-1l-2-2Z" />
        </svg>
        {unread > 0 ? (
          <span aria-hidden="true" className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-700 px-1 text-xs font-bold text-white ring-2 ring-white">
            {badge}
          </span>
        ) : null}
      </button>
      <p className="sr-only" role="status" aria-live="polite">{announcement}</p>

      {open ? (
        <div id="notification-panel" role="region" aria-label="Recent notifications" className="absolute right-0 z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-(--line) bg-white shadow-xl">
          <div className="flex items-center justify-between gap-2 border-b border-(--line) px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Notifications {unread > 0 ? <span className="ml-1 rounded-full bg-rose-700 px-2 py-0.5 text-xs font-bold text-white">{badge}<span className="sr-only"> unread</span></span> : null}
            </h2>
            {unread > 0 ? (
              <button type="button" onClick={() => void markAllRead()} className="min-h-11 px-2 text-sm font-semibold text-teal-800 underline">
                Mark all read
              </button>
            ) : null}
          </div>
          {items.length === 0 && !loaded ? (
            <p role="status" className="px-4 py-6 text-center text-sm text-slate-700">Loading…</p>
          ) : items.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-slate-700">You&apos;re all caught up.</p>
          ) : (
            <ul className="max-h-96 divide-y divide-slate-200 overflow-y-auto">
              {items.map((row) => {
                const view = describeNotification(row.templateKey, row.payload);
                const content = (
                  <>
                    <span className="flex items-start justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {!row.readAt ? <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-teal-700 align-middle" aria-hidden="true" /> : null}
                        {!row.readAt ? <span className="sr-only">Unread: </span> : null}
                        {view.title}
                      </span>
                      <span className="shrink-0 text-xs text-slate-700">{formatRelativeTime(row.createdAt)}</span>
                    </span>
                    {view.body ? <span className="mt-0.5 block text-sm text-slate-700">{view.body}</span> : null}
                  </>
                );
                return (
                  <li key={row.id} className={row.readAt ? "" : "bg-teal-50/60"}>
                    {view.href ? (
                      <Link href={view.href} onClick={() => setOpen(false)} className="block px-4 py-3 hover:bg-slate-50">
                        {content}
                      </Link>
                    ) : (
                      <div className="px-4 py-3">{content}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <Link href={inboxHref} onClick={() => setOpen(false)} className="flex min-h-11 items-center justify-center border-t border-(--line) text-sm font-semibold text-teal-800 hover:bg-slate-50">
            View all notifications
          </Link>
        </div>
      ) : null}
    </div>
  );
}
