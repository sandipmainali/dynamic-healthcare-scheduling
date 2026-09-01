import { NextResponse } from "next/server";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { requireRole } from "@/src/server/auth/require-user";
import { createDoctorSchema } from "@/src/server/validation/appointment";
import { AdminDoctorService } from "@/src/server/services/admin-doctor-service";

export const runtime = "nodejs";

export async function GET() {
  try {
    await requireRole(["SUPERADMIN", "ADMIN"]);
    const doctors = await prisma.doctor.findMany({
      include: {
        user: { select: { email: true, displayName: true, status: true } },
        departments: { include: { department: { select: { name: true, code: true } } } },
      },
      orderBy: { createdAt: "asc" },
    });
    return jsonOk({
      doctors: doctors.map((doctor) => ({
        id: doctor.id,
        name: doctor.user.displayName,
        email: doctor.user.email,
        status: doctor.user.status,
        licenseNo: doctor.licenseNo,
        clinicalStatus: doctor.clinicalStatus,
        specialization: doctor.specialization,
        departments: doctor.departments.map((row) => row.department.name),
      })),
    });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireRole(["SUPERADMIN", "ADMIN"]);
    const parsed = createDoctorSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Invalid request", issues: parsed.error.flatten() }, { status: 400 });
    const created = await new AdminDoctorService(prisma).provisionDoctor({
      ...parsed.data,
      createdById: admin.user.id,
    });
    return jsonOk({ doctorId: created.doctor.id, userId: created.user.id, email: created.user.email }, 201);
  } catch (error) {
    return jsonError(error);
  }
}
