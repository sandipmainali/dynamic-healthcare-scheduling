import { z } from "zod";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value ? value : null));

export const consultationNoteSchema = z.object({
  action: z.enum(["SAVE_DRAFT", "FINALIZE"]),
  chiefComplaint: optionalText(2000),
  findings: optionalText(4000),
  diagnosis: optionalText(2000),
  treatmentPlan: optionalText(4000),
  medications: optionalText(4000),
  precautions: optionalText(4000),
  followUp: optionalText(2000),
  privateNotes: optionalText(4000),
});

export type ConsultationNoteInput = z.infer<typeof consultationNoteSchema>;

export const departmentCreateSchema = z.object({
  name: z.string().trim().min(2, "Department name must be at least 2 characters").max(120),
  description: z.string().trim().max(1000).optional(),
});

export const departmentUpdateSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    description: z.string().trim().max(1000).nullable().optional(),
    active: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: "Nothing to update" });

export const doctorAccessSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("DEACTIVATE"),
    reason: z.string().trim().min(5, "Provide a reason (at least 5 characters) for the audit trail").max(500),
    cancelUpcoming: z.boolean().default(false),
  }),
  z.object({ action: z.literal("REACTIVATE") }),
]);

export const loginBrandingTextSchema = z.object({
  headline: z.string().trim().min(8, "Headline must be at least 8 characters").max(90, "Headline must be 90 characters or fewer"),
  subheadline: z.string().trim().min(8, "Description must be at least 8 characters").max(220, "Description must be 220 characters or fewer"),
});
