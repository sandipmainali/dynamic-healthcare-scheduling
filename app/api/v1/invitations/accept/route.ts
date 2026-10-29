import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { DomainError } from "@/src/server/errors";

export const runtime = "nodejs";

export async function POST() {
  try {
    const cookieStore = await cookies();
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) throw new Error("Supabase environment variables are not configured");
    const supabase = createServerClient(url, key, { cookies: { getAll: () => cookieStore.getAll(), setAll: (items) => items.forEach(({ name, value, options }) => cookieStore.set(name, value, options)) } });
    const { data: { user } } = await supabase.auth.getUser();
    if (!user?.email) throw new DomainError("Authentication is required", 401);
    const email = user.email.toLowerCase();
    const invitation = await prisma.invitation.findFirst({ where: { email, status: "PENDING" }, orderBy: { createdAt: "desc" } });
    if (!invitation) {
      const accepted = await prisma.invitation.findFirst({
        where: { email, status: "ACCEPTED", acceptedUser: { authSubject: user.id } },
        orderBy: { acceptedAt: "desc" },
      });
      if (accepted) return jsonOk({ accepted: true, role: accepted.role, status: "INVITED", alreadyAccepted: true });
      throw new DomainError("No pending invitation found", 404);
    }
    if (invitation.expiresAt < new Date()) {
      await prisma.invitation.update({ where: { id: invitation.id }, data: { status: "EXPIRED" } });
      throw new DomainError("Invitation has expired", 410);
    }
    const role = await prisma.role.upsert({ where: { code: invitation.role }, create: { code: invitation.role }, update: {} });
    const metadataName = user.user_metadata?.full_name;
    const displayName = typeof metadataName === "string" && metadataName.trim() ? metadataName.trim() : null;
    const appUser = await prisma.user.upsert({
      where: { authSubject: user.id },
      create: {
        id: user.id,
        authSubject: user.id,
        email: user.email,
        displayName,
        status: "INVITED",
        updatedAt: new Date(),
      },
      update: { email: user.email, ...(displayName ? { displayName } : {}) },
    });
    await prisma.$transaction([
      prisma.userRole.upsert({ where: { userId_roleId: { userId: appUser.id, roleId: role.id } }, create: { userId: appUser.id, roleId: role.id }, update: {} }),
      prisma.invitation.update({ where: { id: invitation.id }, data: { status: "ACCEPTED", acceptedAt: new Date(), acceptedUserId: appUser.id } }),
    ]);
    return jsonOk({ accepted: true, role: invitation.role, status: appUser.status });
  } catch (error) { return jsonError(error); }
}
