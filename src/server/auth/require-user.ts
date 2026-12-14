import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { prisma } from "@/src/server/db";
import { ApiAuthError } from "@/src/server/errors";
import type { Patient, User } from "@/src/generated/prisma/client";
import { requireStaffMfa } from "./mfa";

export type AppUserContext = {
  authUserId: string;
  user: User & { roles: { role: { code: string } }[]; patient: Patient | null; doctor: { id: string } | null };
  roleCodes: string[];
};

const STAFF_ROLES = ["DOCTOR", "RECEPTIONIST", "ADMIN", "SUPERADMIN"];

async function loadSessionUser(
  options: { allowInvited?: boolean } = {},
  enforceStaffMfa = false,
): Promise<AppUserContext> {
  const cookieStore = await cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Supabase environment variables are not configured");

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (items) => {
        items.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
      },
    },
  });
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) throw new ApiAuthError("Authentication is required", 401);

  const appUser = await prisma.user.findUnique({
    where: { authSubject: user.id },
    include: { patient: true, doctor: true, roles: { include: { role: true } } },
  });
  if (!appUser || (appUser.status !== "ACTIVE" && !(options.allowInvited && appUser.status === "INVITED"))) {
    throw new ApiAuthError("Account is not active", 403);
  }

  const context = {
    authUserId: user.id,
    user: appUser,
    roleCodes: appUser.roles.map((item) => item.role.code),
  };
  if (
    enforceStaffMfa &&
    context.user.status === "ACTIVE" &&
    context.roleCodes.some((code) => STAFF_ROLES.includes(code))
  ) {
    await requireStaffMfa();
  }
  return context;
}

export async function requireUserContext(options?: { allowInvited?: boolean }) {
  return loadSessionUser(options, true);
}

export async function tryUserContext() {
  try {
    return await loadSessionUser({}, false);
  } catch {
    return null;
  }
}

export async function requirePatientContext() {
  const ctx = await loadSessionUser({}, true);
  const cookieStore = await cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Supabase environment variables are not configured");
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (items) => items.forEach(({ name, value, options }) => cookieStore.set(name, value, options)),
    },
  });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email_confirmed_at) throw new ApiAuthError("Email verification is required", 403);
  if (!ctx.user.patient || !ctx.roleCodes.includes("PATIENT")) {
    throw new ApiAuthError("A patient account is required", 403);
  }
  return { ...ctx, user: { ...ctx.user, patient: ctx.user.patient }, patientId: ctx.user.patient.id };
}

export async function requireDoctorContext(options?: { allowInvited?: boolean }) {
  const ctx = await loadSessionUser(options, true);
  if (!ctx.user.doctor || !ctx.roleCodes.includes("DOCTOR")) {
    throw new ApiAuthError("A doctor account is required", 403);
  }
  return { ...ctx, doctorId: ctx.user.doctor.id };
}

export async function requireRole(codes: string[]) {
  const ctx = await loadSessionUser({}, true);
  if (!ctx.roleCodes.some((code) => codes.includes(code))) {
    throw new ApiAuthError("Insufficient permissions", 403);
  }
  return ctx;
}
