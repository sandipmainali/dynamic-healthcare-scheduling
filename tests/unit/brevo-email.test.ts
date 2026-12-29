import { afterEach, describe, expect, it, vi } from "vitest";
import { sendBrevoEmail } from "@/src/server/email/brevo";
import { sendNotificationEmail } from "@/src/server/services/notification-email";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Brevo email delivery", () => {
  it("uses the transactional email API and does not include credentials in the request body", async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 201 }));
    vi.stubGlobal("fetch", fetch);
    const apiKey = "test-api-key";

    await sendBrevoEmail({
      to: { email: "patient@example.test", name: "Patient" },
      sender: { email: "clinic@example.test", name: "Clinic" },
      subject: "A slot opened up",
      html: "<p>Open your account</p>",
      text: "Open your account",
    }, apiKey);

    expect(fetch).toHaveBeenCalledWith("https://api.brevo.com/v3/smtp/email", expect.objectContaining({
      method: "POST",
      headers: expect.objectContaining({ "api-key": apiKey }),
    }));
    expect(fetch.mock.calls[0][1].body).not.toContain(apiKey);
  });

  it("rejects unsuccessful provider responses without returning their response body", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("private response", { status: 401 })));

    await expect(sendBrevoEmail({
      to: { email: "patient@example.test" },
      sender: { email: "clinic@example.test", name: "Clinic" },
      subject: "Notice",
      html: "<p>Notice</p>",
      text: "Notice",
    }, "test-api-key")).rejects.toThrow("HTTP 401");
  });

  it("requires complete server-side Brevo configuration for notification delivery", async () => {
    vi.stubEnv("DATABASE_URL", "postgresql://example");
    vi.stubEnv("BREVO_API_KEY", "test-api-key");
    vi.stubEnv("BREVO_SENDER_EMAIL", "clinic@example.test");
    vi.stubEnv("BREVO_SENDER_NAME", "Clinic");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://clinic.example");
    const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 201 }));
    vi.stubGlobal("fetch", fetch);

    await sendNotificationEmail({
      email: "patient@example.test",
      displayName: "Patient",
      templateKey: "waitlist-slot-available",
      payload: { offeredStartsAt: "2030-01-08T03:00:00.000Z", reason: "private clinical detail" },
    });

    const requestBody = JSON.parse(fetch.mock.calls[0][1].body);
    expect(requestBody.subject).toBe("A slot opened up");
    expect(requestBody.textContent).toContain("View details: https://clinic.example/waitlist");
    expect(requestBody.textContent).toContain("Available time:");
    expect(requestBody.textContent).not.toContain("private clinical detail");
    expect(requestBody.to).toEqual([{ email: "patient@example.test", name: "Patient" }]);
  });
});
