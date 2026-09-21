import { NextResponse } from "next/server";
import { requireUserContext } from "@/src/server/auth/require-user";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { patientProfileSchema } from "@/src/server/validation/appointment";
import { DomainError } from "@/src/server/errors";

export const runtime = "nodejs";

export async function GET() {
  try {
    const ctx = await requireUserContext({ allowInvited: true });
    return jsonOk({
      id: ctx.user.id,
      email: ctx.user.email,
      displayName: ctx.user.displayName,
      status: ctx.user.status,
      roles: ctx.roleCodes,
      patient: ctx.user.patient,
      doctor: ctx.user.doctor,
    });
  } catch (error) {
    return jsonError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const ctx = await requireUserContext();
    const parsed = patientProfileSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request", issues: parsed.error.flatten() }, { status: 400 });
    }
    if (!ctx.user.patient) throw new DomainError("A patient profile is required", 403);
    const patient = await prisma.patient.update({
      where: { id: ctx.user.patient.id },
      data: {
        givenName: parsed.data.givenName,
        familyName: parsed.data.familyName,
        phoneE164: parsed.data.phoneE164,
        dateOfBirth: parsed.data.dateOfBirth ? new Date(parsed.data.dateOfBirth) : undefined,
        gender: parsed.data.gender,
        bloodGroup: parsed.data.bloodGroup,
        addressLine1: parsed.data.addressLine1,
        addressLine2: parsed.data.addressLine2,
        city: parsed.data.city,
        stateProvince: parsed.data.stateProvince,
        postalCode: parsed.data.postalCode,
        country: parsed.data.country,
        emergencyContactName: parsed.data.emergencyContactName,
        emergencyContactPhone: parsed.data.emergencyContactPhone,
        emergencyContactRelation: parsed.data.emergencyContactRelation,
        allergies: parsed.data.allergies,
        chronicConditions: parsed.data.chronicConditions,
        currentMedications: parsed.data.currentMedications,
        insuranceProvider: parsed.data.insuranceProvider,
        insurancePolicyNo: parsed.data.insurancePolicyNo,
        profileCompletedAt: new Date(),
      },
    });
    if (parsed.data.givenName || parsed.data.familyName) {
      await prisma.user.update({
        where: { id: ctx.user.id },
        data: {
          displayName: `${parsed.data.givenName ?? patient.givenName} ${parsed.data.familyName ?? patient.familyName}`.trim(),
        },
      });
    }
    return jsonOk({ patient });
  } catch (error) {
    return jsonError(error);
  }
}
