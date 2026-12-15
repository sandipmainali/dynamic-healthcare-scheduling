import Stripe from "stripe";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import type { Payment, PrismaClient } from "@/src/generated/prisma/client";
import { DomainError } from "@/src/server/errors";
import { getEnv } from "@/src/server/env";
import { BookingService } from "@/src/server/services/booking-service";

export class PaymentService {
  constructor(
    private readonly db: PrismaClient,
    private readonly booking = new BookingService(db),
  ) {}

  private stripeConfigured() {
    const key = process.env.STRIPE_SECRET_KEY;
    return Boolean(key && !key.includes("replace"));
  }

  private stripe() {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key || key.includes("replace")) throw new DomainError("Stripe is not configured", 503, "PAYMENTS_DISABLED");
    return new Stripe(key);
  }

  async createCheckout(
    appointmentId: string,
    patientUserId: string,
    provider: "STRIPE" | "ESEWA" | "CASH",
    idempotencyKey: string = randomUUID(),
  ) {
    if (provider === "ESEWA") return this.createEsewaCheckout(appointmentId, patientUserId);
    if (provider === "CASH") return this.createCashHold(appointmentId);
    return this.createStripeCheckout(appointmentId, patientUserId, idempotencyKey);
  }

  async createCashHold(appointmentId: string) {
    const graceMinutes = getEnv().CASH_PAYMENT_GRACE_MINUTES;
    const payment = await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM appointments WHERE id = ${appointmentId}::uuid FOR UPDATE`;
      const appointment = await tx.appointment.findUniqueOrThrow({ where: { id: appointmentId } });
      if (appointment.status !== "HELD" && appointment.status !== "PENDING_PAYMENT") {
        throw new DomainError("Appointment is not awaiting payment");
      }
      if (appointment.holdExpiresAt && appointment.holdExpiresAt <= new Date()) {
        throw new DomainError("The payment reservation has expired. Please contact the clinic.", 409, "HOLD_EXPIRED");
      }
      const graceDeadline = new Date(appointment.startsAt.getTime() + graceMinutes * 60_000);
      if (graceDeadline <= new Date()) {
        throw new DomainError("The clinic payment window has passed. Please contact reception.", 409, "CASH_WINDOW_EXPIRED");
      }

      const unsettledOnlinePayment = await tx.payment.findFirst({
        where: {
          appointmentId,
          provider: { in: ["STRIPE", "ESEWA"] },
          status: { in: ["PENDING", "AUTHORIZED"] },
        },
        select: { id: true },
      });
      if (unsettledOnlinePayment) {
        throw new DomainError("An online payment is still in progress. Complete or resolve it before choosing cash.", 409);
      }
      const alreadyPaid = await tx.payment.findFirst({
        where: { appointmentId, status: "PAID" },
        select: { id: true },
      });
      if (alreadyPaid) throw new DomainError("This appointment already has a recorded payment.", 409);

      const existingCash = await tx.payment.findFirst({
        where: { appointmentId, provider: "CASH", status: "PENDING" },
        orderBy: { createdAt: "desc" },
      });
      const cashPayment =
        existingCash ??
        (await tx.payment.create({
          data: {
            appointmentId,
            provider: "CASH",
            providerReference: `CASH-${randomUUID().replaceAll("-", "").toUpperCase()}`,
            status: "PENDING",
            amountMinor: appointment.consultationFeeMinor,
            currency: appointment.feeCurrency,
            idempotencyKey: randomUUID(),
          },
        }));

      if (appointment.status === "HELD") {
        await tx.appointment.update({
          where: { id: appointment.id },
          data: { status: "PENDING_PAYMENT", holdExpiresAt: graceDeadline, version: { increment: 1 } },
        });
        await tx.appointmentStatusHistory.create({
          data: {
            appointmentId: appointment.id,
            fromStatus: "HELD",
            toStatus: "PENDING_PAYMENT",
            actorType: "SYSTEM",
            reason: `cash-at-clinic:${cashPayment.id}`,
          },
        });
      } else {
        await tx.appointment.update({
          where: { id: appointment.id },
          data: { holdExpiresAt: graceDeadline },
        });
      }
      return cashPayment;
    });
    return {
      checkoutUrl: null,
      paymentId: payment.id,
      sessionId: null,
      provider: "CASH" as const,
      appointmentStatus: "PENDING_PAYMENT",
      instructions: `Your appointment is reserved. Pay at reception when you arrive, before check-in. The reservation expires ${graceMinutes} minutes after the scheduled start if payment is not recorded.`,
    };
  }

  async createEsewaCheckout(appointmentId: string, patientUserId: string) {
    const merchant = process.env.ESEWA_MERCHANT_CODE;
    const secret = process.env.ESEWA_SECRET;
    if (!merchant || !secret || merchant.includes("replace")) {
      throw new DomainError("eSewa is not configured", 503, "PAYMENTS_DISABLED");
    }
    const appointment = await this.db.appointment.findUniqueOrThrow({
      where: { id: appointmentId },
      include: { department: true },
    });
    if (appointment.consultationFeeMinor <= 0) {
      throw new DomainError("The appointment fee is not configured. Please contact the clinic.", 409, "FEE_NOT_CONFIGURED");
    }
    if (appointment.status !== "HELD" && appointment.status !== "PENDING_PAYMENT") {
      throw new DomainError("Appointment is not awaiting payment");
    }
    const amount = (appointment.consultationFeeMinor / 100).toFixed(2);
    const transactionUuid = randomUUID();
    const signedFields = "total_amount,transaction_uuid,product_code";
    const message = `total_amount=${amount},transaction_uuid=${transactionUuid},product_code=${merchant}`;
    const signature = createHmac("sha256", secret).update(message).digest("base64");
    const payment = await this.db.payment.create({
      data: {
        appointmentId: appointment.id,
        provider: "ESEWA",
        providerReference: transactionUuid,
        status: "PENDING",
        amountMinor: appointment.consultationFeeMinor,
        currency: appointment.feeCurrency,
        idempotencyKey: randomUUID(),
        providerPayload: { merchant, signedFields, patientUserId },
      },
    });
    await this.booking.markPendingPayment(appointment.id, payment.id);
    // eSewa appends "?data=<base64>" itself, so this URL must not already contain a query string.
    const successUrl = `${this.appUrl()}/api/v1/payments/webhooks/esewa`;
    const failureUrl = `${this.appUrl()}/appointments/${appointment.id}?payment=failed`;
    return {
      checkoutUrl: "https://rc-epay.esewa.com.np/api/epay/main/v2/form",
      paymentId: payment.id,
      sessionId: transactionUuid,
      provider: "ESEWA" as const,
      form: {
        amount,
        tax_amount: "0",
        total_amount: amount,
        transaction_uuid: transactionUuid,
        product_code: merchant,
        product_service_charge: "0",
        product_delivery_charge: "0",
        success_url: successUrl,
        failure_url: failureUrl,
        signed_field_names: signedFields,
        signature,
      },
    };
  }

  private verifyEsewaSignature(payload: Record<string, string>) {
    const secret = process.env.ESEWA_SECRET;
    const signedFields = payload.signed_field_names?.split(",").filter(Boolean) ?? ["transaction_code", "status", "total_amount", "transaction_uuid", "product_code", "signed_field_names"];
    if (!secret || !payload.signature || !payload.signed_field_names) return false;
    const message = signedFields.map((field) => `${field}=${payload[field] ?? ""}`).join(",");
    const expected = createHmac("sha256", secret).update(message).digest("base64");
    const actualBuffer = Buffer.from(payload.signature);
    const expectedBuffer = Buffer.from(expected);
    return actualBuffer.length === expectedBuffer.length && timingSafeEqual(actualBuffer, expectedBuffer);
  }

  private async verifyEsewaStatus(payment: Payment) {
    const merchant = process.env.ESEWA_MERCHANT_CODE;
    const endpoint = process.env.ESEWA_STATUS_URL ?? "https://rc.esewa.com.np/api/epay/transaction/status/";
    if (!merchant) throw new DomainError("eSewa is not configured", 503, "PAYMENTS_DISABLED");
    const url = new URL(endpoint);
    url.searchParams.set("product_code", merchant);
    url.searchParams.set("total_amount", (payment.amountMinor / 100).toFixed(2));
    url.searchParams.set("transaction_uuid", payment.providerReference);
    const response = await fetch(url, { method: "GET", cache: "no-store" });
    if (!response.ok) throw new DomainError("Unable to verify the eSewa payment status", 502, "PAYMENT_PROVIDER_ERROR");
    const body = (await response.json()) as { status?: string; transaction_uuid?: string; total_amount?: string; product_code?: string };
    if (
      body.status !== "COMPLETE" ||
      body.transaction_uuid !== payment.providerReference ||
      body.product_code !== merchant ||
      Number(body.total_amount) !== Number((payment.amountMinor / 100).toFixed(2))
    ) {
      return false;
    }
    return true;
  }

  async handleEsewaWebhook(payload: Record<string, string>) {
    if (!payload.transaction_uuid) throw new DomainError("transaction_uuid is required", 400);
    const payment = await this.db.payment.findUnique({ where: { providerReference: payload.transaction_uuid } });
    if (!payment) throw new DomainError("Payment row missing for eSewa transaction", 404);
    if (payment.status === "PAID") return { appointmentId: payment.appointmentId, status: "CONFIRMED", duplicate: true };
    if (!this.verifyEsewaSignature(payload)) {
      await this.db.payment.update({ where: { id: payment.id }, data: { status: "FAILED", providerPayload: { state: "INVALID_SIGNATURE" } } });
      throw new DomainError("Invalid eSewa payment signature", 400, "INVALID_PAYMENT_SIGNATURE");
    }
    if (!(await this.verifyEsewaStatus(payment))) {
      await this.db.payment.update({ where: { id: payment.id }, data: { status: "FAILED", providerPayload: { state: payload.status ?? "NOT_COMPLETE" } } });
      return { appointmentId: payment.appointmentId, status: "PAYMENT_FAILED" };
    }
    const appointment = await this.booking.confirmPaidAppointment(payment.id);
    return { appointmentId: appointment.id, status: appointment.status };
  }

  private appUrl() {
    const value = process.env.NEXT_PUBLIC_APP_URL;
    if (!value) throw new DomainError("Application URL is not configured", 503, "PAYMENTS_DISABLED");
    try {
      const url = new URL(value);
      if (url.protocol !== "https:" && url.hostname !== "localhost") throw new Error("HTTPS is required");
      return url.origin;
    } catch {
      throw new DomainError("Application URL is invalid", 503, "PAYMENTS_DISABLED");
    }
  }

  private async existingStripeCheckout(payment: Payment) {
    if (payment.status === "PAID") {
      return { clientSecret: null, provider: "STRIPE" as const, appointmentStatus: "CONFIRMED" };
    }
    if (!payment.providerReference.startsWith("cs_")) {
      throw new DomainError("Checkout is being prepared. Please retry shortly.", 409, "PAYMENT_INITIALIZING");
    }
    const session = await this.stripe().checkout.sessions.retrieve(payment.providerReference);
    if (!session.client_secret || session.status !== "open") {
      throw new DomainError("This payment attempt is no longer available. Please start a new payment attempt.", 409, "PAYMENT_RETRY_REQUIRED");
    }
    return { clientSecret: session.client_secret, provider: "STRIPE" as const };
  }

  async createStripeCheckout(appointmentId: string, patientUserId: string, idempotencyKey: string) {
    if (!this.stripeConfigured()) {
      throw new DomainError("Stripe is not configured", 503, "PAYMENTS_DISABLED");
    }
    const appointment = await this.db.appointment.findUniqueOrThrow({
      where: { id: appointmentId },
      include: { doctor: { include: { user: true } }, department: true },
    });
    if (appointment.status !== "HELD" && appointment.status !== "PENDING_PAYMENT") {
      throw new DomainError("Appointment is not awaiting payment");
    }
    const amount = Math.max(appointment.consultationFeeMinor, 0);
    if (amount === 0) {
      const payment = await this.db.payment.create({
        data: {
          appointmentId: appointment.id,
          provider: "CASH",
          providerReference: `zero-${appointment.id}`,
          status: "PENDING",
          amountMinor: 0,
          currency: appointment.feeCurrency,
          idempotencyKey: randomUUID(),
        },
      });
      await this.booking.markPendingPayment(appointment.id, payment.id);
      const confirmed = await this.booking.confirmPaidAppointment(payment.id, patientUserId);
      return { checkoutUrl: null, paymentId: payment.id, sessionId: null, appointmentStatus: confirmed.status };
    }
    const replay = await this.db.payment.findUnique({ where: { idempotencyKey } });
    if (replay) {
      if (replay.appointmentId !== appointment.id || replay.provider !== "STRIPE") {
        throw new DomainError("Idempotency key was already used for another payment", 409, "IDEMPOTENCY_KEY_REUSED");
      }
      return this.existingStripeCheckout(replay);
    }
    const appUrl = this.appUrl();
    // Checkout Elements keeps `canConfirm` false until the session has a customer email.
    const patientUser = await this.db.user.findUnique({ where: { id: patientUserId }, select: { email: true } });

    // Persist a local payment intent before calling Stripe. If the browser retries the same
    // request, the idempotency key yields the same Checkout Session rather than another charge.
    const payment = await this.db.payment.create({
      data: {
        appointmentId: appointment.id,
        provider: "STRIPE",
        providerReference: `checkout-pending-${idempotencyKey}`,
        status: "PENDING",
        amountMinor: amount,
        currency: appointment.feeCurrency,
        idempotencyKey,
        providerPayload: { state: "CREATING" },
      },
    });
    await this.booking.markPendingPayment(appointment.id, payment.id);

    let session: Stripe.Checkout.Session;
    try {
      session = await this.stripe().checkout.sessions.create(
        {
          mode: "payment",
          // Checkout Sessions Elements mode gives the patient Stripe's Payment Element without
          // exposing a client-controlled amount or implementing card inputs ourselves.
          ui_mode: "elements",
          return_url: `${appUrl}/appointments/${appointment.id}?checkout=success`,
          client_reference_id: appointment.id,
          ...(patientUser?.email ? { customer_email: patientUser.email } : {}),
          // Keep PHI out of Stripe metadata. The opaque payment ID links the signed Stripe event
          // to our own ledger without exposing a patient ID, symptoms, or clinical reason.
          metadata: { appointmentId: appointment.id, paymentId: payment.id },
          payment_intent_data: { metadata: { appointmentId: appointment.id, paymentId: payment.id } },
          // eSewa and cash are deliberately handled by their own provider flows. The Card option
          // mounts only Stripe's card-capable Payment Element.
          payment_method_types: ["card"],
          line_items: [
            {
              quantity: 1,
              price_data: {
                currency: appointment.feeCurrency.toLowerCase(),
                unit_amount: amount,
                product_data: {
                  name: `${appointment.department.name} consultation`,
                },
              },
            },
          ],
        },
        { idempotencyKey: payment.id },
      );
    } catch (error) {
      await this.db.payment.update({ where: { id: payment.id }, data: { status: "FAILED", providerPayload: { state: "CREATE_FAILED" } } });
      throw error;
    }
    if (!session.client_secret) throw new DomainError("Stripe did not return a Checkout client secret", 502, "PAYMENT_PROVIDER_ERROR");
    await this.db.payment.update({
      where: { id: payment.id },
      data: { providerReference: session.id, providerPayload: { sessionId: session.id } },
    });
    // A Checkout Session client secret is intentionally client-safe. Stripe.js needs it to mount
    // the Payment Element; the database amount and all appointment authorization remain server-side.
    return { clientSecret: session.client_secret, provider: "STRIPE" as const };
  }

  async handleStripeWebhook(rawBody: string, signature: string) {
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!secret) throw new DomainError("Stripe webhook secret is not configured", 503);
    let event: Stripe.Event;
    try {
      event = this.stripe().webhooks.constructEvent(rawBody, signature, secret);
    } catch {
      throw new DomainError("Invalid Stripe webhook signature", 400, "INVALID_WEBHOOK_SIGNATURE");
    }
    const session = event.data.object as Stripe.Checkout.Session;
    if (event.type === "checkout.session.async_payment_failed") {
      const failedPayment = await this.findStripePayment(session);
      if (failedPayment && failedPayment.status === "PENDING") {
        await this.db.payment.update({ where: { id: failedPayment.id }, data: { status: "FAILED", providerPayload: { sessionId: session.id, state: "ASYNC_PAYMENT_FAILED" } } });
      }
      return { ignored: true, type: event.type };
    }
    if (event.type !== "checkout.session.completed" && event.type !== "checkout.session.async_payment_succeeded") {
      return { ignored: true, type: event.type };
    }
    // A completed Checkout Session can still be unpaid for delayed payment methods. The webhook
    // is authoritative, but we confirm an appointment only after Stripe reports settled funds.
    if (session.payment_status !== "paid" && session.payment_status !== "no_payment_required") {
      return { pending: true, type: event.type, paymentStatus: session.payment_status };
    }
    const payment = await this.findStripePayment(session);
    if (!payment) throw new DomainError("Payment row missing for Stripe session", 404);
    if (
      session.amount_total !== payment.amountMinor ||
      session.currency?.toUpperCase() !== payment.currency ||
      session.client_reference_id !== payment.appointmentId
    ) {
      throw new DomainError("Stripe payment details do not match the appointment", 409, "PAYMENT_MISMATCH");
    }
    const appointment = await this.booking.confirmPaidAppointment(payment.id);
    return { appointmentId: appointment.id, status: appointment.status };
  }

  /**
   * Checkout Sessions live longer than the clinic's reservation. Close open sessions before
   * releasing a slot so a patient is not charged for a time that can no longer be confirmed.
   * A settlement race is still recorded and routed to reconciliation by BookingService.
   */
  async expireStaleStripeCheckouts(now = new Date()) {
    const stale = await this.db.payment.findMany({
      where: {
        provider: "STRIPE",
        status: "PENDING",
        appointment: { status: { in: ["HELD", "PENDING_PAYMENT"] }, holdExpiresAt: { lte: now } },
      },
      select: { id: true, providerReference: true },
    });
    if (!this.stripeConfigured()) return { expired: 0 };
    let expired = 0;
    for (const payment of stale) {
      try {
        if (payment.providerReference.startsWith("cs_")) {
          await this.stripe().checkout.sessions.expire(payment.providerReference);
        }
        await this.db.payment.updateMany({ where: { id: payment.id, status: "PENDING" }, data: { status: "VOIDED" } });
        expired += 1;
      } catch {
        // The next minute's job retries provider cleanup. The clinical hold is still released
        // below; a late successful settlement is retained for operational reconciliation.
      }
    }
    return { expired };
  }

  /**
   * Server-to-server reconciliation used when the browser returns from Stripe. It asks Stripe
   * directly for the Checkout Session, so a payment is confirmed even if the webhook is delayed
   * or not reachable (e.g. local development). The confirmation path is the same idempotent
   * one the webhook uses, so both can run without double-confirming.
   */
  async syncStripePayment(appointmentId: string) {
    const payment = await this.db.payment.findFirst({
      where: { appointmentId, provider: "STRIPE", providerReference: { startsWith: "cs_" } },
      orderBy: { createdAt: "desc" },
    });
    if (!payment) throw new DomainError("No card payment found for this appointment", 404);
    if (payment.status === "PAID") return { appointmentId, status: "CONFIRMED", paymentStatus: "paid" };
    const session = await this.stripe().checkout.sessions.retrieve(payment.providerReference);
    if (session.payment_status !== "paid" && session.payment_status !== "no_payment_required") {
      return { appointmentId, status: "PENDING_PAYMENT", paymentStatus: session.payment_status, sessionStatus: session.status };
    }
    if (
      session.amount_total !== payment.amountMinor ||
      session.currency?.toUpperCase() !== payment.currency ||
      session.client_reference_id !== payment.appointmentId
    ) {
      throw new DomainError("Stripe payment details do not match the appointment", 409, "PAYMENT_MISMATCH");
    }
    const appointment = await this.booking.confirmPaidAppointment(payment.id);
    return { appointmentId: appointment.id, status: appointment.status, paymentStatus: session.payment_status };
  }

  private async findStripePayment(session: Stripe.Checkout.Session) {
    const bySession = await this.db.payment.findUnique({ where: { providerReference: session.id } });
    if (bySession) return bySession;
    const paymentId = session.metadata?.paymentId;
    if (!paymentId) return null;
    const byMetadata = await this.db.payment.findUnique({ where: { id: paymentId } });
    return byMetadata?.provider === "STRIPE" && byMetadata.appointmentId === session.metadata?.appointmentId ? byMetadata : null;
  }
}
