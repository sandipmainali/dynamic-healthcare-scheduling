import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { requireUserContext } from "@/src/server/auth/require-user";

export const runtime = "nodejs";

export async function GET() {
  try {
    const ctx = await requireUserContext();
    const notifications = await prisma.notification.findMany({
      where: { userId: ctx.user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    return jsonOk({ notifications });
  } catch (error) {
    return jsonError(error);
  }
}
