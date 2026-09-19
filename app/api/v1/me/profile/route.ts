import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/src/server/db";
import { requireUserContext } from "@/src/server/auth/require-user";
import { requireStaffMfa } from "@/src/server/auth/mfa";
import { jsonError, jsonOk } from "@/src/server/http";
import { DomainError } from "@/src/server/errors";

export const runtime = "nodejs";

const profileSchema = z.object({
  displayName: z.string().trim().min(2).max(160),
  phoneE164: z.string().trim().max(20).optional(),
  licenseNo: z.string().trim().min(3).max(80).optional(),
  education: z.string().trim().max(255).optional(),
  specialization: z.string().trim().max(160).optional(),
  experienceYears: z.number().int().min(0).max(70).optional(),
  consultationTimezone: z.string().trim().min(1).max(64).optional(),
  defaultDurationMinutes: z.number().int().min(5).max(120).optional(),
});

export async function GET() {
  try {
    const ctx = await requireUserContext({ allowInvited: true });
    return jsonOk({ profile: { user: ctx.user, roles: ctx.roleCodes, doctor: ctx.user.doctor } });
  } catch (error) {
    return jsonError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const ctx = await requireUserContext({ allowInvited: true });
    await requireStaffMfa();
    const parsed = profileSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Invalid profile", issues: parsed.error.flatten() }, { status: 400 });
    const isDoctor = ctx.roleCodes.includes("DOCTOR");
    if (isDoctor && !parsed.data.licenseNo && !ctx.user.doctor) {
      throw new DomainError("A medical license number is required for a doctor profile", 400);
    }
    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: ctx.user.id },
        data: { displayName: parsed.data.displayName },
      });
      let doctor = ctx.user.doctor;
      if (isDoctor) {
        doctor = await tx.doctor.upsert({
          where: { userId: ctx.user.id },
          create: {
            userId: ctx.user.id,
            licenseNo: parsed.data.licenseNo!,
            education: parsed.data.education,
            specialization: parsed.data.specialization,
            experienceYears: parsed.data.experienceYears,
            consultationTimezone: parsed.data.consultationTimezone,
            defaultDurationMinutes: parsed.data.defaultDurationMinutes,
          },
          update: {
            ...(parsed.data.licenseNo ? { licenseNo: parsed.data.licenseNo } : {}),
            education: parsed.data.education,
            specialization: parsed.data.specialization,
            experienceYears: parsed.data.experienceYears,
            consultationTimezone: parsed.data.consultationTimezone,
            defaultDurationMinutes: parsed.data.defaultDurationMinutes,
          },
        });
      }
      return { user, doctor };
    });
    return jsonOk({ profile: result });
  } catch (error) {
    return jsonError(error);
  }
}
