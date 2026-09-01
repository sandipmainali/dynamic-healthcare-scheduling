import Stripe from "stripe";
import { createHmac, randomUUID } from "node:crypto";
import type { PrismaClient } from "@/src/generated/prisma/client";
import { DomainError } from "@/src/server/errors";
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

  async createCheckout(appointmentId: string, patientUserId: string, provider: "STRIPE" | "ESEWA" | "CASH") {
    if (provider === "ESEWA") return this.createEsewaCheckout(appointmentId, patientUserId);
    if (provider === "CASH") return this.createCashHold(appointmentId, patientUserId);
    return this.createStripeCheckout(appointmentId, patientUserId);
  }

  async createCashHold(appointmentId: string, patientUserId: string) {
    const appointment = await this.db.appointment.findUniqueOrThrow({ where: { id: appointmentId } });
    if (appointment.status !== "HELD" && appointment.status !== "PENDING_PAYMENT") {
      throw new DomainError("Appointment is not awaiting payment");
    }
    const payment = await this.db.payment.create({
      data: {
        appointmentId: appointment.id,
        provider: "CASH",
        providerReference: `cash-desk-${appointment.id}-${Date.now()}`,
        status: "PENDING",
        amountMinor: appointment.consultationFeeMinor,
        currency: appointment.feeCurrency,
        idempotencyKey: randomUUID(),
      },
    });
    await this.booking.markPendingPayment(appointment.id, payment.id);
    return {
      checkoutUrl: null,
      paymentId: payment.id,
      sessionId: null,
      provider: "CASH" as const,
      appointmentStatus: "PENDING_PAYMENT",
      instructions: "Pay at the reception desk. Staff will confirm cash collection.",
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
    const successUrl = `${process.env.NEXT_PUBLIC_APP_URL}/appointments/${appointment.id}?paid=1`;
    const failureUrl = `${process.env.NEXT_PUBLIC_APP_URL}/appointments/${appointment.id}?paid=0`;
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

  async handleEsewaWebhook(payload: { transaction_uuid?: string; status?: string; signature?: string }) {
    if (!payload.transaction_uuid) throw new DomainError("transaction_uuid is required", 400);
    if (payload.status && payload.status !== "COMPLETE") {
      return { ignored: true, status: payload.status };
    }
    const payment = await this.db.payment.findUnique({ where: { providerReference: payload.transaction_uuid } });
    if (!payment) throw new DomainError("Payment row missing for eSewa transaction", 404);
    const appointment = await this.booking.confirmPaidAppointment(payment.id);
    return { appointmentId: appointment.id, status: appointment.status };
  }

  async createStripeCheckout(appointmentId: string, patientUserId: string) {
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
    const idempotencyKey = randomUUID();
    const session = await this.stripe().checkout.sessions.create({
      mode: "payment",
      success_url: `${process.env.NEXT_PUBLIC_APP_URL}/appointments/${appointment.id}?paid=1`,
      cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/appointments/${appointment.id}?paid=0`,
      client_reference_id: appointment.id,
      metadata: { appointmentId: appointment.id, patientUserId },
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: appointment.feeCurrency.toLowerCase(),
            unit_amount: amount,
            product_data: {
              name: `${appointment.department.name} visit with ${appointment.doctor.user.displayName ?? "Doctor"}`,
            },
          },
        },
      ],
    });
    const payment = await this.db.payment.create({
      data: {
        appointmentId: appointment.id,
        provider: "STRIPE",
        providerReference: session.id,
        status: "PENDING",
        amountMinor: amount,
        currency: appointment.feeCurrency,
        idempotencyKey,
        providerPayload: { sessionId: session.id },
      },
    });
    await this.booking.markPendingPayment(appointment.id, payment.id);
    return { checkoutUrl: session.url, paymentId: payment.id, sessionId: session.id };
  }

  async handleStripeWebhook(rawBody: string, signature: string) {
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!secret) throw new DomainError("Stripe webhook secret is not configured", 503);
    const event = this.stripe().webhooks.constructEvent(rawBody, signature, secret);
    if (event.type !== "checkout.session.completed") return { ignored: true, type: event.type };
    const session = event.data.object as Stripe.Checkout.Session;
    const payment = await this.db.payment.findUnique({ where: { providerReference: session.id } });
    if (!payment) throw new DomainError("Payment row missing for Stripe session", 404);
    const appointment = await this.booking.confirmPaidAppointment(payment.id);
    return { appointmentId: appointment.id, status: appointment.status };
  }
}
