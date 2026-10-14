import { describe, expect, it, vi } from "vitest";
import { PaymentService } from "@/src/server/services/payment-service";

const session = (overrides: Record<string, unknown> = {}) => ({
  id: "cs_test_123",
  payment_status: "paid",
  amount_total: 150000,
  currency: "npr",
  client_reference_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  metadata: { paymentId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", appointmentId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" },
  ...overrides,
});

function serviceFor(event: { type: string; data: { object: unknown } }) {
  const db = {
    payment: {
      findUnique: vi.fn().mockResolvedValue({
        id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
        appointmentId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        provider: "STRIPE",
        providerReference: "cs_test_123",
        amountMinor: 150000,
        currency: "NPR",
        status: "PENDING",
      }),
      update: vi.fn(),
    },
  };
  const booking = { confirmPaidAppointment: vi.fn().mockResolvedValue({ id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", status: "CONFIRMED" }) };
  const paymentService = new PaymentService(db as never, booking as never);
  (paymentService as unknown as { stripe: () => unknown }).stripe = () => ({
    webhooks: { constructEvent: vi.fn().mockReturnValue(event) },
  });
  return { paymentService, db, booking };
}

describe("PaymentService Stripe webhooks", () => {
  it("does not confirm an unpaid completed Checkout Session", async () => {
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_test";
    const { paymentService, db, booking } = serviceFor({
      type: "checkout.session.completed",
      data: { object: session({ payment_status: "unpaid" }) },
    });

    await expect(paymentService.handleStripeWebhook("body", "signature")).resolves.toMatchObject({ pending: true });
    expect(db.payment.findUnique).not.toHaveBeenCalled();
    expect(booking.confirmPaidAppointment).not.toHaveBeenCalled();
  });

  it("confirms only a paid Session whose amount, currency, and appointment all match", async () => {
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_test";
    const { paymentService, booking } = serviceFor({
      type: "checkout.session.completed",
      data: { object: session() },
    });

    await expect(paymentService.handleStripeWebhook("body", "signature")).resolves.toEqual({
      appointmentId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      status: "CONFIRMED",
    });
    expect(booking.confirmPaidAppointment).toHaveBeenCalledWith("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb");
  });

  it("rejects a paid event with a mismatched amount before it can confirm an appointment", async () => {
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_test";
    const { paymentService, booking } = serviceFor({
      type: "checkout.session.completed",
      data: { object: session({ amount_total: 1 }) },
    });

    await expect(paymentService.handleStripeWebhook("body", "signature")).rejects.toMatchObject({ code: "PAYMENT_MISMATCH" });
    expect(booking.confirmPaidAppointment).not.toHaveBeenCalled();
  });
});

describe("PaymentService Stripe return sync", () => {
  const retrieve = (value: unknown) => ({ checkout: { sessions: { retrieve: vi.fn().mockResolvedValue(value) } } });
  const build = (stripeSession: unknown) => {
    const db = {
      payment: {
        findFirst: vi.fn().mockResolvedValue({
          id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
          appointmentId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          providerReference: "cs_test_123",
          amountMinor: 150000,
          currency: "NPR",
          status: "PENDING",
        }),
      },
    };
    const booking = { confirmPaidAppointment: vi.fn().mockResolvedValue({ id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", status: "CONFIRMED" }) };
    const service = new PaymentService(db as never, booking as never);
    (service as unknown as { stripe: () => unknown }).stripe = () => retrieve(stripeSession);
    return { service, booking };
  };

  it("confirms the appointment when Stripe reports the session as paid", async () => {
    const { service, booking } = build(session());
    await expect(service.syncStripePayment("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa")).resolves.toMatchObject({ status: "CONFIRMED" });
    expect(booking.confirmPaidAppointment).toHaveBeenCalledOnce();
  });

  it("does not confirm while the session is unpaid", async () => {
    const { service, booking } = build(session({ payment_status: "unpaid", status: "open" }));
    await expect(service.syncStripePayment("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa")).resolves.toMatchObject({ paymentStatus: "unpaid" });
    expect(booking.confirmPaidAppointment).not.toHaveBeenCalled();
  });
});

describe("PaymentService Stripe Checkout Elements session", () => {
  it("uses the appointment fee from the database and returns only the Checkout client secret", async () => {
    process.env.STRIPE_SECRET_KEY = "sk_test";
    process.env.NEXT_PUBLIC_APP_URL = "https://clinic.example";
    const checkoutCreate = vi.fn().mockResolvedValue({
      id: "cs_test_123",
      client_secret: "cs_test_123_secret_client_safe",
    });
    const appointment = {
      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      status: "HELD",
      consultationFeeMinor: 150000,
      feeCurrency: "NPR",
      department: { name: "Cardiology" },
      doctor: { user: { displayName: "Dr. Example" } },
    };
    const db = {
      appointment: { findUniqueOrThrow: vi.fn().mockResolvedValue(appointment) },
      user: { findUnique: vi.fn().mockResolvedValue({ email: "patient@example.com" }) },
      payment: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({ id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" }),
        update: vi.fn(),
      },
    };
    const booking = { markPendingPayment: vi.fn() };
    const paymentService = new PaymentService(db as never, booking as never);
    (paymentService as unknown as { stripe: () => unknown }).stripe = () => ({ checkout: { sessions: { create: checkoutCreate } } });

    await expect(
      paymentService.createStripeCheckout(appointment.id, "patient-user-id", "cccccccc-cccc-4ccc-8ccc-cccccccccccc"),
    ).resolves.toEqual({ clientSecret: "cs_test_123_secret_client_safe", provider: "STRIPE" });

    expect(checkoutCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: "payment",
        ui_mode: "elements",
        return_url: `https://clinic.example/appointments/${appointment.id}?checkout=success`,
        payment_method_types: ["card"],
        client_reference_id: appointment.id,
        customer_email: "patient@example.com",
      }),
      { idempotencyKey: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" },
    );
    expect(checkoutCreate.mock.calls[0][0].line_items[0].price_data.unit_amount).toBe(150000);
  });
});
