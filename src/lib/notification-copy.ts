export type NotificationTone = "info" | "success" | "warning";
export type NotificationView = { title: string; body: string; tone: NotificationTone; href: string | null };

type Entry = { title: string; body: (payload: Record<string, unknown>) => string; tone: NotificationTone };

function untilText(payload: Record<string, unknown>) {
  if (typeof payload.until !== "string") return "";
  const date = new Date(payload.until);
  if (Number.isNaN(date.getTime())) return "";
  return ` until about ${new Intl.DateTimeFormat("en-NP", { timeStyle: "short", timeZone: "Asia/Kathmandu" }).format(date)}`;
}

// Copy deliberately stays generic: notification text can appear on lock screens and shared devices,
// so it never includes diagnoses, medications or document names.
const COPY: Record<string, Entry> = {
  "appointment-confirmed": { title: "Appointment confirmed", tone: "success", body: () => "Your appointment is confirmed." },
  "appointment-no-show": { title: "Appointment attendance updated", tone: "warning", body: () => "The clinic recorded that you did not attend this appointment. Contact the clinic if you believe this is incorrect." },
  "appointment-moved-earlier": { title: "Appointment moved earlier", tone: "success", body: () => "Your appointment has been moved to the earlier time you accepted." },
  "appointment-reminder": { title: "Appointment reminder", tone: "info", body: () => "You have an upcoming appointment. Please confirm that you will attend." },
  "appointment-doctor-unavailable": { title: "Doctor unavailable", tone: "warning", body: (payload) => `Your doctor is unavailable${untilText(payload)}. You can request a refund or reschedule.` },
  "appointment-doctor-delayed": { title: "Your doctor is running late", tone: "warning", body: (payload) => `Your doctor is delayed${untilText(payload)}. Your appointment is still booked; you can keep it, reschedule or cancel.` },
  "appointment-transfer-offer": { title: "Replacement doctor offered", tone: "warning", body: () => "Your doctor became unavailable and a colleague has been offered. Review the options." },
  "appointment-referral-offer": { title: "Referral offer", tone: "info", body: (payload) => `Your doctor referred you to another clinician${payload.reason ? ` (${String(payload.reason)})` : ""}. Review the offer.` },
  "payment-received-appointment-not-confirmed": { title: "Payment received", tone: "warning", body: () => "We received your payment but the slot could not be confirmed. Our team will contact you." },
  "waitlist-slot-available": {
    title: "A slot opened up",
    tone: "success",
    body: (payload) =>
      payload.earlier
        ? "An earlier time is available and reserved for you for 10 minutes. Accept it, or keep your current appointment."
        : "A slot is available from your waiting list. Book it before someone else does.",
  },
  "consultation-note-available": { title: "Visit note available", tone: "info", body: () => "Your doctor shared a note from your visit." },
  "consultation-note-updated": { title: "Visit note updated", tone: "info", body: () => "Your doctor updated the note from your visit." },
  "doctor-password-reset": { title: "Account action required", tone: "warning", body: () => "An account action requires your attention." },
};

export function describeNotification(templateKey: string, payload: Record<string, unknown>): NotificationView {
  const entry = COPY[templateKey];
  const appointmentId = typeof payload.appointmentId === "string" ? payload.appointmentId : null;
  const href = templateKey.startsWith("consultation-note") ? "/consultations" : templateKey === "waitlist-slot-available" ? "/waitlist" : appointmentId ? `/appointments/${appointmentId}` : null;
  if (!entry) return { title: templateKey.replaceAll("-", " "), body: "", tone: "info", href };
  return { title: entry.title, body: entry.body(payload), tone: entry.tone, href };
}

export function formatRelativeTime(iso: string, now = Date.now()) {
  const seconds = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return "Just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  return days < 7 ? `${days} day${days === 1 ? "" : "s"} ago` : new Date(iso).toLocaleDateString("en-GB", { dateStyle: "medium" });
}
