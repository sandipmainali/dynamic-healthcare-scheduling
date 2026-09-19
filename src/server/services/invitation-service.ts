import { InvitationRole, InvitationStatus } from "@/src/generated/prisma/client";
import { prisma } from "@/src/server/db";
import { createAdminSupabase } from "@/src/lib/supabase/admin";
import { DomainError } from "@/src/server/errors";

const STAFF_ROLES = new Set(["ADMIN", "RECEPTIONIST", "DOCTOR", "SUPERADMIN"]);

export async function createInvitation(input: {
  email: string; role: InvitationRole; invitedById: string; idempotencyKey: string; origin: string;
}) {
  if (!STAFF_ROLES.has(input.role)) throw new DomainError("Invalid staff role");
  const existing = await prisma.invitation.findUnique({
    where: { email_role_idempotencyKey: { email: input.email.toLowerCase(), role: input.role, idempotencyKey: input.idempotencyKey } },
  });
  if (existing) return existing;
  const inviter = await prisma.user.findUnique({ where: { id: input.invitedById }, include: { roles: { include: { role: true } } } });
  const inviterRoles = inviter?.roles.map((r) => r.role.code) ?? [];
  if (input.role === InvitationRole.ADMIN && !inviterRoles.includes("SUPERADMIN")) {
    throw new DomainError("Only a super-admin can invite an admin", 403);
  }
  if (input.role === InvitationRole.SUPERADMIN && !inviterRoles.includes("SUPERADMIN")) {
    throw new DomainError("Only a super-admin can invite a super-admin", 403);
  }
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const admin = createAdminSupabase();
  const { data, error } = await admin.auth.admin.inviteUserByEmail(input.email, {
    redirectTo: `${input.origin}/auth/callback?next=/invitations/accept`,
    data: { account_type: input.role },
  });
  if (error || !data.user) throw new DomainError(error?.message ?? "Unable to send invitation", 502, "INVITATION_SEND_FAILED");
  return prisma.invitation.create({
    data: { email: input.email.toLowerCase(), role: input.role, invitedById: input.invitedById, idempotencyKey: input.idempotencyKey, expiresAt, lastSentAt: new Date() },
  });
}

export async function resendInvitation(id: string, origin: string) {
  const invitation = await prisma.invitation.findUnique({ where: { id } });
  if (!invitation || invitation.status !== InvitationStatus.PENDING) throw new DomainError("Invitation is not pending", 409);
  if (invitation.expiresAt < new Date()) throw new DomainError("Invitation has expired", 410);
  const admin = createAdminSupabase();
  const { error } = await admin.auth.admin.inviteUserByEmail(invitation.email, {
    redirectTo: `${origin}/auth/callback?next=/invitations/accept`, data: { account_type: invitation.role },
  });
  if (error) throw new DomainError(error.message, 502, "INVITATION_SEND_FAILED");
  return prisma.invitation.update({ where: { id }, data: { lastSentAt: new Date() } });
}
