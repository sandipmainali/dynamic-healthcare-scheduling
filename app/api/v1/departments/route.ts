import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";

export const runtime = "nodejs";

export async function GET() {
  try {
    const departments = await prisma.department.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
      select: { id: true, code: true, name: true, description: true },
    });
    return jsonOk({ departments });
  } catch (error) {
    return jsonError(error);
  }
}
