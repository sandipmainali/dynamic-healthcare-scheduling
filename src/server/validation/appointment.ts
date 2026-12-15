import { z } from "zod";
import { localTimeSchema } from "@/src/server/validation/availability";

export const visitTypeSchema = z.enum(["NEW", "FOLLOW_UP", "TELEHEALTH", "PROCEDURE", "ROUTINE_CHECKUP", "WALK_IN"]);
export const patientVisitTypeSchema = z.enum(["NEW", "FOLLOW_UP", "ROUTINE_CHECKUP"]);
export const dateOnlySchema = z.string().date();
export const uuidSchema = z.string().uuid();

export const createAppointmentSchema = z.object({
  doctorId: z.string().uuid(),
  departmentId: z.string().uuid(),
  startsAt: z.iso.datetime().transform((value) => new Date(value)),
  visitType: patientVisitTypeSchema,
  reason: z.string().trim().max(1000).optional(),
  symptoms: z.string().trim().max(2000).optional(),
  documentIds: z.array(z.string().uuid()).max(3).optional(),
}).strict();

export const appointmentPrioritySchema = z.object({
  priority: z.enum(["ROUTINE", "URGENT", "EMERGENCY"]),
}).strict();

export type CreateAppointmentPayload = z.infer<typeof createAppointmentSchema>;

export const checkoutSchema = z.object({
  appointmentId: z.string().uuid(),
  provider: z.enum(["STRIPE", "ESEWA", "CASH"]).default("STRIPE"),
});

export const walkInSchema = z.object({
  doctorId: z.string().uuid(),
  departmentId: z.string().uuid(),
  givenName: z.string().trim().min(1).max(100),
  familyName: z.string().trim().min(1).max(100),
  phoneE164: z.string().max(20).optional(),
  startsAt: z.iso.datetime().transform((value) => new Date(value)),
  visitType: z.enum(["WALK_IN", "NEW", "FOLLOW_UP"]).default("WALK_IN"),
});

export const consultSchema = z.object({
  action: z.enum(["START", "COMPLETE", "NOTE"]),
  note: z.string().trim().max(8000).optional(),
});

const phoneNumberSchema = z.preprocess(
  (value) => (typeof value === "string" ? value.replace(/[\s()-]/g, "") : value),
  z.string().regex(/^\+977\d{10}$/, "Use Nepal's +977 country code followed by exactly 10 digits, for example +9779861122333").optional(),
);

export const patientProfileSchema = z.object({
  givenName: z.string().trim().min(1).max(100).optional(),
  familyName: z.string().trim().min(1).max(100).optional(),
  phoneE164: phoneNumberSchema,
  dateOfBirth: z.string().date().optional(),
  gender: z.enum(["FEMALE", "MALE", "OTHER", "UNDISCLOSED"]).optional(),
  bloodGroup: z.string().max(8).optional(),
  addressLine1: z.string().trim().max(200).optional(),
  addressLine2: z.string().trim().max(200).optional(),
  city: z.string().trim().max(100).optional(),
  stateProvince: z.string().trim().max(100).optional(),
  postalCode: z.string().trim().max(20).optional(),
  country: z.string().trim().max(100).optional(),
  emergencyContactName: z.string().trim().max(150).optional(),
  emergencyContactPhone: phoneNumberSchema,
  emergencyContactRelation: z.string().trim().max(60).optional(),
  allergies: z.string().trim().max(2000).optional(),
  chronicConditions: z.string().trim().max(2000).optional(),
  currentMedications: z.string().trim().max(2000).optional(),
  insuranceProvider: z.string().trim().max(150).optional(),
  insurancePolicyNo: z.string().trim().max(80).optional(),
});

export const cashConfirmSchema = z.object({
  appointmentId: z.string().uuid(),
});

export const transferDecisionSchema = z.object({
  offerId: z.string().uuid(),
  decision: z.enum(["ACCEPT", "REJECT", "REFUND", "RESCHEDULE"]),
  rescheduleStartsAt: z.iso.datetime().transform((value) => new Date(value)).optional(),
});

export const attendanceSchema = z.object({
  attending: z.boolean(),
});

export const doctorTransferRequestSchema = z.object({
  targetDepartmentId: z.string().uuid(),
  targetDoctorId: z.string().uuid().optional(),
  reason: z.string().trim().min(1, "Describe the patient's condition or reason for the transfer").max(1000),
});

export const doctorStatusSchema = z
  .object({
    clinicalStatus: z.enum(["AVAILABLE", "BUSY", "UNAVAILABLE", "EMERGENCY"]),
    reason: z.string().trim().max(500).optional(),
    /** Minutes from now until the doctor is back. */
    durationMinutes: z.number().int().min(5).max(1440).optional(),
    /** Alternative to durationMinutes: an absolute return time. */
    until: z.string().datetime({ offset: true }).optional(),
  })
  .refine((value) => value.clinicalStatus === "AVAILABLE" || value.durationMinutes !== undefined || value.until !== undefined, {
    message: "Choose when you will be back",
    path: ["durationMinutes"],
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
});

export const visitTypeDurationSchema = z.object({
  visitType: z.enum(["NEW", "FOLLOW_UP", "TELEHEALTH", "PROCEDURE", "ROUTINE_CHECKUP", "WALK_IN"]),
  minMinutes: z.number().int().min(5).max(240),
  maxMinutes: z.number().int().min(5).max(240),
  defaultMinutes: z.number().int().min(5).max(240),
}).refine((value) => value.minMinutes <= value.maxMinutes, {
  message: "minMinutes must be less than or equal to maxMinutes",
  path: ["maxMinutes"],
}).refine((value) => value.defaultMinutes >= value.minMinutes && value.defaultMinutes <= value.maxMinutes, {
  message: "defaultMinutes must be between minMinutes and maxMinutes",
  path: ["defaultMinutes"],
});

export const joinWaitlistSchema = z.object({
  doctorId: z.string().uuid(),
  departmentId: z.string().uuid(),
  visitType: patientVisitTypeSchema,
  preferredDate: z.string().date(),
  reason: z.string().trim().max(500).optional(),
  currentAppointmentId: z.string().uuid().optional(),
}).strict();

export const availabilityRuleSchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  startLocalTime: localTimeSchema,
  endLocalTime: localTimeSchema,
  effectiveFrom: z.string().date(),
  effectiveTo: z.string().date().optional(),
  slotIntervalMinutes: z.number().int().min(5).max(60).default(5),
}).refine((value) => value.startLocalTime < value.endLocalTime, {
  message: "endLocalTime must be after startLocalTime",
  path: ["endLocalTime"],
}).refine((value) => !value.effectiveTo || value.effectiveFrom <= value.effectiveTo, {
  message: "effectiveTo must be on or after effectiveFrom",
  path: ["effectiveTo"],
});
