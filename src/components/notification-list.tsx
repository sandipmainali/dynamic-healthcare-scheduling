"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/src/lib/api";

type NotificationRow = {
  id: string;
  templateKey: string;
  payload: Record<string, unknown>;
  readAt: string | null;
  createdAt: string;
};

const templateCopy: Record<string, (payload: Record<string, unknown>) => string> = {
  "appointment-transfer-offer": () => "Your doctor became unavailable. A colleague has been offered as a replacement — review and accept, reject, refund, or reschedule.",
  "appointment-referral-offer": (payload) => `Your doctor referred you to another clinician${payload.reason ? ` (${String(payload.reason)})` : ""}. Review the offer below.`,
  "appointment-doctor-unavailable": () => "Your doctor is unavailable and no colleague had an open slot. You can request a refund or reschedule.",
  "appointment-confirmed": () => "Your appointment is confirmed.",
  "doctor-password-reset": () => "An account action requires your attention.",
};

function describe(row: NotificationRow) {
  const render = templateCopy[row.templateKey];
  return render ? render(row.payload) : row.templateKey.replaceAll("-", " ");
}

export function NotificationList({ notifications }: { notifications: NotificationRow[] }) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  async function markRead(id: string) {
    setPendingId(id);
    try {
      await api(`/api/v1/notifications/${id}/read`, { method: "POST" });
      startTransition(() => router.refresh());
    } finally {
      setPendingId(null);
    }
  }

  return (
    <ul className="space-y-3">
      {notifications.map((row) => {
        const appointmentId = typeof row.payload.appointmentId === "string" ? row.payload.appointmentId : null;
        return (
          <li
            key={row.id}
            className={`rounded-2xl border p-5 ${row.readAt ? "border-(--line) bg-white" : "border-teal-300 bg-teal-50"}`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-medium">{describe(row)}</p>
                <p className="mt-1 text-xs text-slate-500">{new Date(row.createdAt).toLocaleString()}</p>
              </div>
              {!row.readAt ? (
                <button
                  type="button"
                  disabled={pendingId === row.id}
                  onClick={() => void markRead(row.id)}
                  className="shrink-0 rounded-lg border px-3 py-1.5 text-sm disabled:opacity-60"
                >
                  {pendingId === row.id ? "Marking…" : "Mark as read"}
                </button>
              ) : (
                <span className="text-xs text-slate-500">Read</span>
              )}
            </div>
            {appointmentId ? (
              <Link href={`/appointments/${appointmentId}`} className="mt-3 inline-block text-sm text-teal-800 underline">
                View appointment
              </Link>
            ) : null}
          </li>
        );
      })}
      {!notifications.length ? (
        <li className="rounded-2xl border border-dashed border-(--line) bg-white p-6 text-center text-sm text-slate-600">
          No notifications yet.
        </li>
      ) : null}
    </ul>
  );
}
