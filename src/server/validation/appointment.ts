import { z } from "zod";

export const createAppointmentSchema = z.object({
  doctorId: z.string().uuid(),
  departmentId: z.string().uuid(),
  startsAt: z.iso.datetime().transform((value) => new Date(value)),
  estimatedMinutes: z.number().int().min(5).max(240).optional(),
  visitType: z.enum(["NEW", "FOLLOW_UP", "TELEHEALTH", "PROCEDURE", "ROUTINE_CHECKUP", "WALK_IN"]),
  priority: z.enum(["ROUTINE", "URGENT", "EMERGENCY"]).optional(),
  reason: z.string().trim().max(1000).optional(),
});

export type CreateAppointmentPayload = z.infer<typeof createAppointmentSchema>;

export const checkoutSchema = z.object({
  appointmentId: z.string().uuid(),
  provider: z.enum(["STRIPE", "ESEWA"]).default("STRIPE"),
});

export const transferDecisionSchema = z.object({
  offerId: z.string().uuid(),
  decision: z.enum(["ACCEPT", "REJECT", "REFUND", "RESCHEDULE"]),
  rescheduleStartsAt: z.iso.datetime().transform((value) => new Date(value)).optional(),
});

export const attendanceSchema = z.object({
  attending: z.boolean(),
});

export const doctorStatusSchema = z.object({
  clinicalStatus: z.enum(["AVAILABLE", "BUSY", "UNAVAILABLE", "EMERGENCY"]),
  reason: z.string().trim().max(500).optional(),
});

export const createDoctorSchema = z.object({
  email: z.string().email(),
  displayName: z.string().min(2).max(160),
  licenseNo: z.string().min(3).max(80),
  departmentId: z.string().uuid(),
  dateOfBirth: z.string().date().optional(),
  phoneE164: z.string().max(20).optional(),
  gender: z.enum(["FEMALE", "MALE", "OTHER", "UNDISCLOSED"]).optional(),
  education: z.string().max(255).optional(),
  specialization: z.string().max(160).optional(),
  experienceYears: z.number().int().min(0).max(70).optional(),
  defaultDurationMinutes: z.number().int().min(5).max(120).default(25),
  authSubject: z.string().uuid(),
});

export const availabilityRuleSchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  startLocalTime: z.string().regex(/^\d{2}:\d{2}$/),
  endLocalTime: z.string().regex(/^\d{2}:\d{2}$/),
  effectiveFrom: z.string().date(),
  effectiveTo: z.string().date().optional(),
  slotIntervalMinutes: z.number().int().min(5).max(60).default(5),
});
