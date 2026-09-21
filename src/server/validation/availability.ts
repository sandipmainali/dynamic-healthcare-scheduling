import { z } from "zod";

export const localTimeSchema = z
  .string()
  .regex(/^\d{2}:\d{2}$/)
  .refine((value) => {
    const [hours, minutes] = value.split(":").map(Number);
    return hours <= 23 && minutes <= 59;
  }, "must be a valid 24-hour time");

const timeRangeSchema = z.object({ start: localTimeSchema, end: localTimeSchema }).refine((value) => value.start < value.end, {
  message: "end must be after start",
  path: ["end"],
});

/**
 * A day's weekly template is expressed to the doctor as one gross working window (e.g. 9 AM–5 PM)
 * plus any number of break windows carved out of it (e.g. a 1–2 PM lunch break). The server
 * expands this into one or more contiguous `AvailabilityRule` rows per day — see
 * `computeSegments` in `weekly-template-service.ts`.
 */
export const dayTemplateSchema = z
  .object({
    grossStart: localTimeSchema,
    grossEnd: localTimeSchema,
    slotIntervalMinutes: z.number().int().min(5).max(60),
    breaks: z.array(timeRangeSchema).max(10).default([]),
    effectiveFrom: z.string().date(),
  })
  .refine((value) => value.grossStart < value.grossEnd, {
    message: "End time must be after start time",
    path: ["grossEnd"],
  });

export const dayToggleSchema = z.object({ active: z.boolean() });

export const copyDaySchema = z.object({
  targetDays: z.array(z.number().int().min(0).max(6)).min(1).max(6),
});

export const scheduleBlockSchema = z
  .object({
    startsAt: z.iso.datetime().transform((value) => new Date(value)),
    endsAt: z.iso.datetime().transform((value) => new Date(value)),
    kind: z.enum(["BREAK", "LEAVE", "EMERGENCY", "ADMINISTRATIVE"]),
    reason: z.string().trim().max(500).optional(),
  })
  .refine((value) => value.startsAt < value.endsAt, {
    message: "endsAt must be after startsAt",
    path: ["endsAt"],
  });
