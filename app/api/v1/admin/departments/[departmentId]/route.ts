import { NextResponse } from "next/server";
import { prisma } from "@/src/server/db";
import { requireRole } from "@/src/server/auth/require-user";
import { jsonError, jsonOk } from "@/src/server/http";
import { DomainError } from "@/src/server/errors";
import { departmentUpdateSchema } from "@/src/server/validation/admin-and-notes";

export const runtime = "nodejs";

export async function PATCH(request: Request, context: { params: Promise<{ departmentId: string }> }) {
  try {
    const actor = await requireRole(["ADMIN", "SUPERADMIN"]);
    const { departmentId } = await context.params;
    const parsed = departmentUpdateSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });
    }
    const current = await prisma.department.findUnique({ where: { id: departmentId } });
    if (!current) throw new DomainError("Department not found", 404);

    const name = parsed.data.name?.replace(/\s+/g, " ");
    if (name && name.toLowerCase() !== current.name.toLowerCase()) {
      const duplicate = await prisma.department.findFirst({ where: { name: { equals: name, mode: "insensitive" }, NOT: { id: departmentId } } });
      if (duplicate) throw new DomainError(`A department named "${duplicate.name}" already exists`, 409);
    }
    if (parsed.data.active === false && current.active) {
      const upcoming = await prisma.appointment.count({
        where: { departmentId, startsAt: { gte: new Date() }, status: { in: ["HELD", "PENDING_PAYMENT", "CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"] } },
      });
      if (upcoming > 0) {
        throw new DomainError(`Cannot deactivate: ${upcoming} upcoming appointment(s) are booked in this department. Reschedule or complete them first.`, 409);
      }
    }
    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.department.update({
        where: { id: departmentId },
        data: {
          ...(name ? { name } : {}),
          ...(parsed.data.description !== undefined ? { description: parsed.data.description || null } : {}),
          ...(parsed.data.active !== undefined ? { active: parsed.data.active } : {}),
        },
      });
      await tx.auditLog.create({
        data: {
          action: "department.update",
          entityType: "department",
          entityId: departmentId,
          actorUserId: actor.user.id,
          before: { name: current.name, description: current.description, active: current.active },
          after: { name: row.name, description: row.description, active: row.active },
        },
      });
      return row;
    });
    return jsonOk({ department: updated });
  } catch (error) {
    return jsonError(error);
  }
}
