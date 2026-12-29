import { describeNotification } from "@/src/lib/notification-copy";
import { sendBrevoEmail } from "@/src/server/email/brevo";
import { getEnv } from "@/src/server/env";

type NotificationEmailInput = {
  email: string;
  displayName: string | null;
  templateKey: string;
  payload: Record<string, unknown>;
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

function formatOfferedTime(value: unknown) {
  if (typeof value !== "string") return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-NP", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kathmandu",
  }).format(date);
}

function objectPayload(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

export async function sendNotificationEmail(input: NotificationEmailInput) {
  const env = getEnv();
  if (!env.BREVO_API_KEY || !env.BREVO_SENDER_EMAIL || !env.BREVO_SENDER_NAME) {
    throw new Error("BREVO_API_KEY, BREVO_SENDER_EMAIL, and BREVO_SENDER_NAME are required for notification delivery");
  }

  const payload = objectPayload(input.payload);
  const notification = describeNotification(input.templateKey, {
    ...(typeof payload.appointmentId === "string" ? { appointmentId: payload.appointmentId } : {}),
    ...(input.templateKey === "waitlist-slot-available" && typeof payload.earlier === "boolean"
      ? { earlier: payload.earlier }
      : {}),
  });
  const offeredTime = input.templateKey === "waitlist-slot-available"
    ? formatOfferedTime(payload.offeredStartsAt)
    : null;
  const body = [
    notification.body || "Sign in to your account to view this update.",
    offeredTime ? `Available time: ${offeredTime}.` : null,
  ].filter(Boolean).join(" ");
  const actionUrl = new URL(notification.href ?? "/notifications", env.NEXT_PUBLIC_APP_URL).toString();
  const escapedTitle = escapeHtml(notification.title);
  const escapedBody = escapeHtml(body);
  const escapedUrl = escapeHtml(actionUrl);

  await sendBrevoEmail(
    {
      to: { email: input.email, name: input.displayName ?? undefined },
      sender: { email: env.BREVO_SENDER_EMAIL, name: env.BREVO_SENDER_NAME },
      subject: notification.title,
      text: `${notification.title}\n\n${body}\n\nView details: ${actionUrl}`,
      html: `<main><h1>${escapedTitle}</h1><p>${escapedBody}</p><p><a href="${escapedUrl}">View details</a></p></main>`,
    },
    env.BREVO_API_KEY,
  );
}
