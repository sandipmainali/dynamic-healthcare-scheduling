import { NextResponse } from "next/server";
import { prisma } from "@/src/server/db";
import { requireRole } from "@/src/server/auth/require-user";
import { jsonError, jsonOk } from "@/src/server/http";
import { DomainError } from "@/src/server/errors";
import { departmentCreateSchema } from "@/src/server/validation/admin-and-notes";

export const runtime = "nodejs";

function departmentCodeFromName(name: string) {
  const code = name
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s-]+/g, "_")
    .toUpperCase()
    .slice(0, 32);
  return code || "DEPT";
}

export async function GET() {
  try {
    await requireRole(["ADMIN", "SUPERADMIN"]);
    const departments = await prisma.department.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { doctors: true } } },
    });
    return jsonOk({
      departments: departments.map((row) => ({
        id: row.id,
        code: row.code,
        name: row.name,
        description: row.description,
        active: row.active,
        doctorCount: row._count.doctors,
      })),
    });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireRole(["ADMIN", "SUPERADMIN"]);
    const parsed = departmentCreateSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });
    }
    const name = parsed.data.name.replace(/\s+/g, " ");
    const duplicate = await prisma.department.findFirst({ where: { name: { equals: name, mode: "insensitive" } } });
    if (duplicate) throw new DomainError(`A department named "${duplicate.name}" already exists`, 409);

    let code = departmentCodeFromName(name);
    if (await prisma.department.findUnique({ where: { code } })) {
      code = `${code.slice(0, 27)}_${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    }
    const department = await prisma.$transaction(async (tx) => {
      const created = await tx.department.create({ data: { name, code, description: parsed.data.description || null } });
      await tx.auditLog.create({
        data: { action: "department.create", entityType: "department", entityId: created.id, actorUserId: actor.user.id, after: { name, code } },
      });
      return created;
    });
    return jsonOk({ department }, 201);
  } catch (error) {
    return jsonError(error);
  }
}
