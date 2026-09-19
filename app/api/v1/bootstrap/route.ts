import { NextResponse } from "next/server";
import { prisma } from "@/src/server/db";
import { createAdminSupabase } from "@/src/lib/supabase/admin";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const secret = request.headers.get("x-bootstrap-secret");
  if (!secret || secret !== process.env.SUPERADMIN_BOOTSTRAP_SECRET) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const existing = await prisma.userRole.findFirst({ where: { role: { code: "SUPERADMIN" } } });
  if (existing) return NextResponse.json({ error: "Bootstrap has already been completed" }, { status: 409 });
  const body = await request.json() as { email?: string; password?: string; displayName?: string };
  if (!body.email || !body.password || body.password.length < 12) return NextResponse.json({ error: "email and a 12-character password are required" }, { status: 400 });
  const supabase = createAdminSupabase();
  const { data, error } = await supabase.auth.admin.createUser({ email: body.email, password: body.password, email_confirm: true, user_metadata: { full_name: body.displayName ?? "", account_type: "SUPERADMIN" } });
  if (error || !data.user) return NextResponse.json({ error: error?.message ?? "Unable to bootstrap" }, { status: 502 });
  const role = await prisma.role.upsert({ where: { code: "SUPERADMIN" }, create: { code: "SUPERADMIN", description: "Super administrator" }, update: {} });
  const user = await prisma.user.upsert({
    where: { authSubject: data.user.id },
    create: {
      id: data.user.id,
      authSubject: data.user.id,
      email: body.email,
      displayName: body.displayName,
      status: "ACTIVE",
      updatedAt: new Date(),
    },
    update: { status: "ACTIVE", email: body.email, displayName: body.displayName, updatedAt: new Date() },
  });
  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: user.id, roleId: role.id } },
    create: { userId: user.id, roleId: role.id },
    update: {},
  });
  return NextResponse.json({ userId: user.id }, { status: 201 });
}
